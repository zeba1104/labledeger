import express from 'express';
import { generateSampleQr } from '../services/qrService.js';
import { getCollection, updateCollection } from '../models/dbAdapter.js';
import { authenticate, authorizeRoles, forbidViewer } from '../middleware/auth.js';
import { generateSampleId } from '../services/sampleIdService.js';
import { logAudit } from '../services/auditService.js';
import { checkAndNotifyExpiringSamples } from '../services/expiryAlertService.js';

const router = express.Router();

// Optional tube / vial size in millilitres (e.g. 2 for a 2 ml cryovial).
// Returns null when empty or invalid so older samples simply have "not set".
function parseContainerVolume(value) {
  if (value === null || value === '' || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 && n <= 1000 ? Math.round(n * 1000) / 1000 : null;
}

// Statuses a sample may hold (same order as the client's SAMPLE_STATUSES; also the status sort order)
export const SAMPLE_STATUS_VALUES = ['Stored', 'In Transit', 'Quarantined', 'Depleted', 'Disposed'];
const STATUS_RANK = Object.fromEntries(SAMPLE_STATUS_VALUES.map((s, i) => [s, i]));

const BULK_MAX_IDS = 200;
const DAY_MS = 86400000;

// Shared search / type / status / box filters (used by the plain list and the paged list)
export function applySampleFilters(samples, { search, type, status, boxId } = {}) {
  let result = samples;

  if (search) {
    const s = String(search).toLowerCase();
    result = result.filter(item =>
      item.sampleId?.toLowerCase().includes(s) ||
      item.name?.toLowerCase().includes(s) ||
      item.donorId?.toLowerCase().includes(s) ||
      item.type?.toLowerCase().includes(s) ||
      item.storagePath?.toLowerCase().includes(s)
    );
  }

  if (type) {
    result = result.filter(item => item.type === type);
  }

  if (status) {
    result = result.filter(item => item.status === status);
  }

  if (boxId) {
    result = result.filter(item => item.storageLocation?.boxId === boxId);
  }

  return result;
}

// Expired, or expiring within `soonDays` calendar days. Same UTC-day maths as the client's getExpiryInfo.
export function isExpiringOrExpired(expiryDate, now = new Date(), soonDays = 7) {
  if (!expiryDate) return false;
  const expiry = new Date(expiryDate);
  if (Number.isNaN(expiry.getTime())) return false;
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const day = Date.UTC(expiry.getUTCFullYear(), expiry.getUTCMonth(), expiry.getUTCDate());
  const days = Math.round((day - today) / DAY_MS);
  return days <= soonDays; // days < 0 is expired, 0..soonDays is expiring soon
}

export const SAMPLE_VIEWS = ['all', 'expiring', 'in_transit', 'mine'];

function matchesSampleView(view, sample, userName, now) {
  switch (view) {
    case 'expiring':
      return isExpiringOrExpired(sample.expiryDate, now);
    case 'in_transit':
      return sample.status === 'In Transit';
    case 'mine':
      return Boolean(userName) && sample.registeredBy === userName;
    default:
      return true;
  }
}

const toTime = (value) => {
  const t = new Date(value).getTime();
  return Number.isNaN(t) ? 0 : t;
};

const SAMPLE_SORTERS = {
  id: (a, b) => String(a.sampleId || '').localeCompare(String(b.sampleId || ''), undefined, { numeric: true, sensitivity: 'base' }),
  name: (a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { sensitivity: 'base' }),
  status: (a, b) => (STATUS_RANK[a.status] ?? 99) - (STATUS_RANK[b.status] ?? 99),
  registered: (a, b) => toTime(a.createdAt) - toTime(b.createdAt),
};

// Reads ?page=&limit= (page is 1-based). Limit falls back to the default and is capped at max.
export function parsePaging(query, defaultLimit, maxLimit) {
  const rawPage = parseInt(query.page, 10);
  const rawLimit = parseInt(query.limit, 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, maxLimit) : defaultLimit;
  return { page, limit };
}

// Slices one page. A page past the end is clamped to the last page, so the response's `page` may differ from the request.
export function paginate(list, page, limit) {
  const total = list.length;
  const pages = Math.max(1, Math.ceil(total / limit));
  const current = Math.min(page, pages);
  const start = (current - 1) * limit;
  return { items: list.slice(start, start + limit), total, page: current, limit, pages };
}

// The paged registry: filters -> view counts -> view -> sort -> page
export function buildSamplesPage(allSamples, query, userName, now = new Date()) {
  const { page, limit } = parsePaging(query, 25, 100);
  const view = SAMPLE_VIEWS.includes(query.view) ? query.view : 'all';
  const sortKey = SAMPLE_SORTERS[query.sort] ? query.sort : 'registered';
  const dir = query.order === 'asc' ? 1 : -1;

  const filtered = applySampleFilters(allSamples, query);

  const viewCounts = { all: 0, expiring: 0, in_transit: 0, mine: 0 };
  for (const s of filtered) {
    viewCounts.all += 1;
    if (matchesSampleView('expiring', s, userName, now)) viewCounts.expiring += 1;
    if (matchesSampleView('in_transit', s, userName, now)) viewCounts.in_transit += 1;
    if (matchesSampleView('mine', s, userName, now)) viewCounts.mine += 1;
  }

  const sorter = SAMPLE_SORTERS[sortKey];
  const inView = filtered
    .filter(s => matchesSampleView(view, s, userName, now))
    .sort((a, b) =>
      sorter(a, b) * dir ||
      // Stable tie-break so rows never jump between pages: newest first, then by record ID
      toTime(b.createdAt) - toTime(a.createdAt) ||
      String(a._id || '').localeCompare(String(b._id || ''))
    );

  return { ...paginate(inView, page, limit), viewCounts };
}

// GET all samples (with filters: search, type, status, boxId)
// Without ?page it returns the plain array as before. With ?page it returns
// { items, total, page, limit, pages, viewCounts } and also takes view, sort and order.
router.get('/', authenticate, (req, res) => {
  if (req.query.page !== undefined) {
    return res.json(buildSamplesPage(getCollection('samples'), req.query, req.user?.name));
  }

  const { limit } = req.query;
  let samples = applySampleFilters(getCollection('samples'), req.query);

  // Sort newest first
  samples = [...samples].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  if (limit) {
    samples = samples.slice(0, parseInt(limit, 10));
  }

  res.json(samples);
});

// Pure part of the bulk status change: mutates the matching samples in `samples` and reports what happened.
export function applyBulkStatus(samples, ids, status, nowIso = new Date().toISOString()) {
  const notFound = [];
  const changed = []; // { sample, oldData }
  let unchanged = 0;
  const seen = new Set();

  for (const rawId of ids) {
    const id = typeof rawId === 'string' || typeof rawId === 'number' ? String(rawId).trim() : '';
    const index = id ? samples.findIndex(s => s._id === id || s.sampleId === id) : -1;
    if (index === -1) {
      notFound.push(rawId);
      continue;
    }
    if (seen.has(index)) continue; // same sample listed twice (by _id and sampleId, or repeated)
    seen.add(index);

    const sample = samples[index];
    if (sample.status === status) {
      unchanged += 1;
      continue;
    }
    const oldData = { quantity: sample.quantity, status: sample.status };
    sample.status = status;
    sample.updatedAt = nowIso;
    changed.push({ sample, oldData });
  }

  return { changed, notFound, unchanged };
}

// POST /api/samples/bulk-status  body: { ids: [...], status }
// Same roles as the single update (PUT /:id). One audit entry per changed sample.
router.post('/bulk-status', authenticate, forbidViewer, authorizeRoles('Admin', 'Researcher', 'Technician'), (req, res) => {
  const { ids, status } = req.body || {};

  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ message: 'Validation failed: ids must be a non-empty list of sample IDs.' });
  }
  if (ids.length > BULK_MAX_IDS) {
    return res.status(400).json({ message: `Validation failed: at most ${BULK_MAX_IDS} samples can be updated at once.` });
  }
  if (!SAMPLE_STATUS_VALUES.includes(status)) {
    return res.status(400).json({ message: `Validation failed: status must be one of ${SAMPLE_STATUS_VALUES.join(', ')}.` });
  }

  const samples = getCollection('samples');
  const { changed, notFound, unchanged } = applyBulkStatus(samples, ids, status);

  if (changed.length > 0) {
    updateCollection('samples', samples);
  }

  for (const { sample, oldData } of changed) {
    logAudit({
      action: 'UPDATE_SAMPLE',
      performedBy: req.user.name,
      performedRole: req.user.role,
      entityType: 'Sample',
      entityId: sample.sampleId,
      details: `${req.user.name} changed status of ${sample.sampleId} to ${sample.status}`,
      oldData,
      newData: { quantity: sample.quantity, status: sample.status },
      ip: req.ip
    });
  }

  res.json({ updated: changed.length, notFound, unchanged });
});

// GET /api/samples/alerts/expiring
// Surveillance query: Returns samples expiring within the threshold (default 7 days) and expired samples
router.get('/alerts/expiring', authenticate, async (req, res) => {
  try {
    const days = parseInt(req.query.days || '7', 10);
    const result = await checkAndNotifyExpiringSamples(days, false);
    res.json(result);
  } catch (err) {
    console.error('Error querying expiring samples:', err);
    res.status(500).json({ message: 'Error checking expiring samples: ' + err.message });
  }
});

// POST /api/samples/alerts/trigger-cron
// Manual/Vercel cron trigger: Scans and immediately dispatches nodemailer alert emails to sample owners
router.post('/alerts/trigger-cron', authenticate, forbidViewer, async (req, res) => {
  try {
    const days = parseInt(req.body?.days || req.query?.days || '7', 10);
    console.log(`🚀 [Manual Trigger] Initiating expiry check & email alerts for threshold: ${days} days...`);
    const result = await checkAndNotifyExpiringSamples(days, true);

    res.json({
      message: `Surveillance complete: ${result.expiringCount} sample(s) expiring in ${days} days. Dispatched notifications.`,
      result
    });
  } catch (err) {
    console.error('Error triggering expiry surveillance:', err);
    res.status(500).json({ message: 'Error triggering expiry surveillance: ' + err.message });
  }
});

// GET sample by sampleId (for QR code scanner quick lookup: e.g. /api/samples/by-id/LAB-2026-0001)
router.get('/by-id/:sampleId', authenticate, (req, res) => {
  const targetId = req.params.sampleId.trim().toUpperCase();
  const samples = getCollection('samples');
  const sample = samples.find(s => s.sampleId?.toUpperCase() === targetId);

  if (!sample) {
    return res.status(404).json({ message: `Sample with ID ${targetId} not found in repository.` });
  }

  res.json(sample);
});

// GET single sample with full chain / story:
// identity, location, movements (transfers), experiments, and audit changes!
router.get('/:id', authenticate, (req, res) => {
  const samples = getCollection('samples');
  const sample = samples.find(s => s._id === req.params.id || s.sampleId === req.params.id);

  if (!sample) {
    return res.status(404).json({ message: 'Sample record not found.' });
  }

  // Related transfers
  const transfers = getCollection('transfers')
    .filter(t => t.sampleId === sample.sampleId)
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  // Related experiment notes
  const experiments = getCollection('experiments')
    .filter(e => e.sampleIds && e.sampleIds.includes(sample.sampleId))
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  // Related audit logs
  const auditLogs = getCollection('auditLogs')
    .filter(a => a.entityId === sample.sampleId || a.entityId === sample._id || (a.details && a.details.includes(sample.sampleId)))
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  res.json({
    sample,
    transfers,
    experiments,
    auditLogs
  });
});

// POST create / register sample (Admin, Researcher)
router.post('/', authenticate, forbidViewer, authorizeRoles('Admin', 'Researcher', 'Technician'), async (req, res) => {
  try {
    const {
      name,
      type,
      quantity,
      unit,
      concentration,
      donorId,
      temperatureReq,
      storageLocation, // { roomId, freezerId, shelfId, rackId, boxId, position }
      storagePath,
      notes,
      customSampleId,
      expiryDate,
      containerVolumeMl // optional: tube / vial size in ml, used for the 3D fill level
    } = req.body;

    // Validations
    if (!name || !type || quantity === undefined || !unit) {
      return res.status(400).json({
        message: 'Validation failed: Sample Name, Type, Quantity, and Unit are required.'
      });
    }

    if (Number(quantity) <= 0) {
      return res.status(400).json({
        message: 'Validation failed: Quantity must be a positive number greater than 0.'
      });
    }

    const samples = getCollection('samples');

    // Generate unique Sample ID: e.g. LAB-2026-0001
    const sampleId = customSampleId ? customSampleId.trim().toUpperCase() : generateSampleId();

    // Collision check for ID
    if (samples.some(s => s.sampleId === sampleId)) {
      return res.status(400).json({ message: `Sample ID ${sampleId} already exists in registry.` });
    }

    // Check position collision in the same box
    if (storageLocation?.boxId && storageLocation?.position) {
      const occupied = samples.find(
        s => s.storageLocation?.boxId === storageLocation.boxId &&
             s.storageLocation?.position?.toUpperCase() === storageLocation.position.toUpperCase() &&
             s.status === 'Stored'
      );
      if (occupied) {
        return res.status(400).json({
          message: `Position conflict: Box slot ${storageLocation.position} is already occupied by ${occupied.sampleId} (${occupied.name}).`
        });
      }
    }

    // QR code = direct link to the sample's page (see services/qrService.js)
    const { qrCodeData, qrUrl } = await generateSampleQr(sampleId);

    const newSample = {
      _id: 'SMP-' + Date.now().toString(36).toUpperCase(),
      sampleId,
      name,
      type,
      quantity: Number(quantity),
      unit,
      concentration: concentration || 'N/A',
      donorId: donorId || 'N/A',
      temperatureReq: temperatureReq || '-80°C',
      storageLocation: storageLocation || {},
      storagePath: storagePath || 'Unassigned',
      status: 'Stored',
      notes: notes || '',
      expiryDate: expiryDate ? new Date(expiryDate).toISOString() : null,
      containerVolumeMl: parseContainerVolume(containerVolumeMl),
      registeredBy: req.user.name,
      registeredRole: req.user.role,
      qrCodeData,
      qrUrl,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    samples.push(newSample);
    updateCollection('samples', samples);

    // Audit Log
    logAudit({
      action: 'CREATE_SAMPLE',
      performedBy: req.user.name,
      performedRole: req.user.role,
      entityType: 'Sample',
      entityId: sampleId,
      details: `${req.user.name} registered sample ${sampleId} (${name}) at ${storagePath || 'Unassigned'}`,
      newData: { sampleId, name, type, quantity, unit, position: storageLocation?.position },
      ip: req.ip
    });

    res.status(201).json({
      message: `Sample ${sampleId} registered successfully`,
      sample: newSample
    });
  } catch (err) {
    console.error('Error creating sample:', err);
    res.status(500).json({ message: 'Internal server error creating sample: ' + err.message });
  }
});

// PUT update sample details or quantity/status
// Roles: Admin, Researcher, Technician (Technician can update quantity and status)
router.put('/:id', authenticate, forbidViewer, authorizeRoles('Admin', 'Researcher', 'Technician'), async (req, res) => {
  const samples = getCollection('samples');
  const index = samples.findIndex(s => s._id === req.params.id || s.sampleId === req.params.id);

  if (index === -1) {
    return res.status(404).json({ message: 'Sample not found.' });
  }

  const existing = samples[index];
  const oldData = { ...existing };
  const { name, type, quantity, unit, concentration, donorId, temperatureReq, status, notes, storageLocation, storagePath, expiryDate, containerVolumeMl } = req.body;

  // Container size is a physical property of the tube; any editor may set it
  if (containerVolumeMl !== undefined) existing.containerVolumeMl = parseContainerVolume(containerVolumeMl);

  // Technician restrictions: Can update quantity, status, notes, but not change name or type if not allowed
  if (req.user.role === 'Technician') {
    if (quantity !== undefined) existing.quantity = Number(quantity);
    if (status !== undefined) existing.status = status;
    if (notes !== undefined) existing.notes = notes;
    if (expiryDate !== undefined) existing.expiryDate = expiryDate ? new Date(expiryDate).toISOString() : null;
  } else {
    // Admin & Researcher
    if (name) existing.name = name;
    if (type) existing.type = type;
    if (quantity !== undefined) existing.quantity = Number(quantity);
    if (unit) existing.unit = unit;
    if (concentration !== undefined) existing.concentration = concentration;
    if (donorId !== undefined) existing.donorId = donorId;
    if (temperatureReq !== undefined) existing.temperatureReq = temperatureReq;
    if (status !== undefined) existing.status = status;
    if (notes !== undefined) existing.notes = notes;
    if (storageLocation) existing.storageLocation = storageLocation;
    if (storagePath) existing.storagePath = storagePath;
    if (expiryDate !== undefined) existing.expiryDate = expiryDate ? new Date(expiryDate).toISOString() : null;
  }

  existing.updatedAt = new Date().toISOString();
  samples[index] = existing;
  updateCollection('samples', samples);

  // Formulate clear audit details matching PDF example: "Ravi edited the quantity of sample 0005 on 10 Nov"
  let detailMsg = `${req.user.name} updated sample ${existing.sampleId}`;
  if (oldData.quantity !== existing.quantity) {
    detailMsg = `${req.user.name} edited the quantity of sample ${existing.sampleId} from ${oldData.quantity} to ${existing.quantity} ${existing.unit}`;
  } else if (oldData.status !== existing.status) {
    detailMsg = `${req.user.name} changed status of ${existing.sampleId} to ${existing.status}`;
  }

  logAudit({
    action: 'UPDATE_SAMPLE',
    performedBy: req.user.name,
    performedRole: req.user.role,
    entityType: 'Sample',
    entityId: existing.sampleId,
    details: detailMsg,
    oldData: { quantity: oldData.quantity, status: oldData.status },
    newData: { quantity: existing.quantity, status: existing.status },
    ip: req.ip
  });

  res.json({ message: 'Sample updated successfully', sample: existing });
});

// DELETE sample (Admin only! As per PDF, Technician & Researcher & Viewer cannot delete)
router.delete('/:id', authenticate, authorizeRoles('Admin'), (req, res) => {
  const samples = getCollection('samples');
  const index = samples.findIndex(s => s._id === req.params.id || s.sampleId === req.params.id);

  if (index === -1) {
    return res.status(404).json({ message: 'Sample not found.' });
  }

  const removed = samples.splice(index, 1)[0];
  updateCollection('samples', samples);

  logAudit({
    action: 'DELETE_SAMPLE',
    performedBy: req.user.name,
    performedRole: req.user.role,
    entityType: 'Sample',
    entityId: removed.sampleId,
    details: `Admin ${req.user.name} deleted sample ${removed.sampleId} (${removed.name})`,
    oldData: { sampleId: removed.sampleId, name: removed.name },
    ip: req.ip
  });

  res.json({ message: `Sample ${removed.sampleId} deleted permanently.` });
});

export default router;
