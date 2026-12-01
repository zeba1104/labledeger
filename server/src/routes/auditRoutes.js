import express from 'express';
import { getCollection } from '../models/dbAdapter.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

const DAY_MS = 86400000;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

// Shared search / action / entityType / user filters (used by the plain list and the paged list)
export function applyAuditFilters(logs, { search, action, entityType, user } = {}) {
  let result = logs;

  if (search) {
    const s = String(search).toLowerCase();
    result = result.filter(l =>
      l.details?.toLowerCase().includes(s) ||
      l.performedBy?.toLowerCase().includes(s) ||
      l.entityId?.toLowerCase().includes(s) ||
      l.action?.toLowerCase().includes(s)
    );
  }

  if (action) {
    result = result.filter(l => l.action === action);
  }

  if (entityType) {
    result = result.filter(l => l.entityType === entityType);
  }

  if (user) {
    result = result.filter(l => l.performedBy?.toLowerCase().includes(String(user).toLowerCase()));
  }

  return result;
}

const sortNewestFirst = (logs) => [...logs].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

// Parses a from / to bound. A date-only value (YYYY-MM-DD) covers that whole UTC day, so the
// range is inclusive by day; a full ISO date-time (the client sends local-day bounds this way) is used as given.
// Returns undefined when absent, null when invalid.
export function parseDateBound(value, edge) {
  if (value === undefined || value === null || value === '') return undefined;
  const str = String(value).trim();
  if (DATE_ONLY.test(str)) {
    const start = Date.parse(`${str}T00:00:00.000Z`);
    if (Number.isNaN(start)) return null;
    return edge === 'end' ? start + DAY_MS - 1 : start;
  }
  const t = Date.parse(str);
  return Number.isNaN(t) ? null : t;
}

function parsePaging(query, defaultLimit, maxLimit) {
  const rawPage = parseInt(query.page, 10);
  const rawLimit = parseInt(query.limit, 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, maxLimit) : defaultLimit;
  return { page, limit };
}

// The paged audit list: existing filters + actor + from/to -> newest first -> page.
// Throws { status: 400 } for an unreadable date.
export function buildAuditPage(allLogs, query) {
  const { page, limit } = parsePaging(query, 50, 200);
  const fromTime = parseDateBound(query.from, 'start');
  const toTime = parseDateBound(query.to, 'end');
  if (fromTime === null || toTime === null) {
    const err = new Error(`Invalid ${fromTime === null ? 'from' : 'to'} date. Use an ISO date such as 2026-01-31.`);
    err.status = 400;
    throw err;
  }

  let logs = applyAuditFilters(allLogs, query);

  if (query.actor) {
    logs = logs.filter(l => l.performedBy === query.actor);
  }

  if (fromTime !== undefined || toTime !== undefined) {
    logs = logs.filter(l => {
      const t = new Date(l.timestamp).getTime();
      if (Number.isNaN(t)) return false;
      if (fromTime !== undefined && t < fromTime) return false;
      if (toTime !== undefined && t > toTime) return false;
      return true;
    });
  }

  logs = sortNewestFirst(logs);

  const total = logs.length;
  const pages = Math.max(1, Math.ceil(total / limit));
  const current = Math.min(page, pages); // a page past the end is clamped to the last page
  const start = (current - 1) * limit;

  const actors = [...new Set(allLogs.map(l => l.performedBy).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));

  return { items: logs.slice(start, start + limit), total, page: current, limit, pages, actors };
}

// GET all audit logs (with filters)
// Without ?page it returns the plain array as before. With ?page it returns
// { items, total, page, limit, pages, actors } and also takes actor, from and to.
router.get('/', authenticate, (req, res) => {
  if (req.query.page !== undefined) {
    try {
      return res.json(buildAuditPage(getCollection('auditLogs'), req.query));
    } catch (err) {
      return res.status(err.status || 500).json({ message: err.message });
    }
  }

  const { limit } = req.query;
  let logs = applyAuditFilters(getCollection('auditLogs'), req.query);

  // Sort chronologically newest first
  logs = sortNewestFirst(logs);

  if (limit) {
    logs = logs.slice(0, parseInt(limit, 10));
  }

  res.json(logs);
});

// GET export audit log data (CSV or JSON report - perfect for Viewer / Auditor role)
router.get('/export', authenticate, (req, res) => {
  const { format } = req.query;
  const logs = getCollection('auditLogs');

  if (format === 'csv') {
    const headers = ['Log_ID', 'Timestamp', 'User', 'Role', 'Action', 'Entity_Type', 'Entity_ID', 'Details', 'IP_Address'];
    const rows = logs.map(l => [
      `"${l._id}"`,
      `"${l.timestamp}"`,
      `"${(l.performedBy || '').replace(/"/g, '""')}"`,
      `"${l.performedRole || ''}"`,
      `"${l.action || ''}"`,
      `"${l.entityType || ''}"`,
      `"${l.entityId || ''}"`,
      `"${(l.details || '').replace(/"/g, '""')}"`,
      `"${l.ipAddress || ''}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="LabLedger_Audit_Report.csv"');
    return res.send(csvContent);
  }

  res.json({
    exportDate: new Date().toISOString(),
    totalEntries: logs.length,
    auditedBy: req.user.name,
    logs
  });
});

export default router;
