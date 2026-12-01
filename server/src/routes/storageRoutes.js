import express from 'express';
import { getCollection, updateCollection } from '../models/dbAdapter.js';
import { authenticate, authorizeRoles, forbidViewer } from '../middleware/auth.js';
import { logAudit } from '../services/auditService.js';

const router = express.Router();

// GET full storage tree hierarchy (Rooms -> Freezers -> Shelves -> Racks -> Boxes)
router.get('/tree', authenticate, (req, res) => {
  const nodes = getCollection('storageNodes');
  const samples = getCollection('samples');

  // Helper to build hierarchy
  const buildTree = (parentId = null) => {
    return nodes
      .filter(n => n.parentId === parentId)
      .map(node => {
        const children = buildTree(node._id);
        // Calculate sample count in this branch
        let sampleCount = 0;
        if (node.type === 'box') {
          sampleCount = samples.filter(s => s.storageLocation?.boxId === node._id && s.status === 'Stored').length;
        } else {
          sampleCount = children.reduce((sum, c) => sum + (c.sampleCount || 0), 0);
        }
        return {
          ...node,
          sampleCount,
          children
        };
      });
  };

  const tree = buildTree(null);
  res.json({ tree, allNodes: nodes });
});

// GET box grid view with position matrix (A1 to I9 or A1 to H12)
router.get('/box/:boxId', authenticate, (req, res) => {
  const nodes = getCollection('storageNodes');
  const box = nodes.find(n => n._id === req.params.boxId);

  if (!box) {
    return res.status(404).json({ message: 'Storage box not found.' });
  }

  const samples = getCollection('samples');
  const boxSamples = samples.filter(s => s.storageLocation?.boxId === box._id && s.status === 'Stored');

  // Matrix generation: default 9x9 (Rows A..I, Cols 1..9)
  const rows = box.gridRows || 9;
  const cols = box.gridCols || 9;
  const rowLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'].slice(0, rows);

  const grid = [];
  for (let r = 0; r < rows; r++) {
    const rowName = rowLetters[r];
    const cells = [];
    for (let c = 1; c <= cols; c++) {
      const pos = `${rowName}${c}`;
      const sample = boxSamples.find(s => s.storageLocation?.position?.toUpperCase() === pos.toUpperCase());
      cells.push({
        position: pos,
        isOccupied: !!sample,
        sample: sample ? {
          _id: sample._id,
          sampleId: sample.sampleId,
          name: sample.name,
          type: sample.type,
          quantity: sample.quantity,
          unit: sample.unit,
          registeredBy: sample.registeredBy,
          createdAt: sample.createdAt
        } : null
      });
    }
    grid.push({ rowName, cells });
  }

  res.json({
    box,
    dimensions: { rows, cols, totalSlots: rows * cols, occupiedSlots: boxSamples.length },
    grid,
    samples: boxSamples
  });
});

/* ------------------------------------------------------------------
 * 3D storage support
 * ------------------------------------------------------------------
 * Optional layout fields on storage nodes (older records may lack them;
 * sensible defaults are applied when reading, so no data migration is needed):
 *   order:  number  - position among siblings (falls back to creation order)
 *   layout: object  - freezer: { style: 'upright' | 'chest' }
 */
const FREEZER_STYLES = ['upright', 'chest'];

function sanitizeLayout(type, layout) {
  if (!layout || typeof layout !== 'object') return undefined;
  if (type === 'freezer') {
    return { style: FREEZER_STYLES.includes(layout.style) ? layout.style : 'upright' };
  }
  return undefined;
}

function sanitizeOrder(order) {
  const n = Number(order);
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : undefined;
}

const ROW_LETTERS = 'ABCDEFGHIJKLMNOP'.split('');

// "B3" -> { row: 1, col: 2 } (zero-based), or null when it doesn't parse
function parsePosition(pos) {
  const m = /^([A-P])(\d{1,2})$/i.exec(String(pos || '').trim());
  if (!m) return null;
  return { row: ROW_LETTERS.indexOf(m[1].toUpperCase()), col: Number(m[2]) - 1 };
}

/**
 * GET /api/storage/scene
 * The whole storage hierarchy in one response, shaped for the 3D explorer:
 * rooms > freezers > shelves > racks > boxes > tubes, with occupancy totals
 * (used / total slots) on every level. Children are sorted by `order`.
 * Optional ?roomId= limits the result to one room.
 */
router.get('/scene', authenticate, (req, res) => {
  const nodes = getCollection('storageNodes');
  const samples = getCollection('samples');
  const stored = samples.filter(s => s.status === 'Stored' && s.storageLocation?.boxId);

  const childrenOf = (parentId) =>
    nodes
      .map((n, i) => ({ n, i }))
      .filter(({ n }) => (n.parentId || null) === parentId)
      .sort((a, b) => (a.n.order ?? a.i) - (b.n.order ?? b.i))
      .map(({ n }) => n);

  const build = (node) => {
    const base = {
      _id: node._id,
      name: node.name,
      type: node.type,
      temperature: node.temperature || null,
      notes: node.notes || '',
      path: node.path || node.name,
      order: node.order ?? null,
      layout: node.type === 'freezer' ? { style: node.layout?.style || 'upright' } : null,
    };

    if (node.type === 'box') {
      const rows = node.gridRows || 9;
      const cols = node.gridCols || 9;
      const tubes = stored
        .filter(s => s.storageLocation.boxId === node._id)
        .map(s => {
          const p = parsePosition(s.storageLocation.position);
          return {
            _id: s._id,
            sampleId: s.sampleId,
            name: s.name,
            type: s.type,
            status: s.status,
            position: s.storageLocation.position,
            row: p?.row ?? null,
            col: p?.col ?? null,
            quantity: s.quantity,
            unit: s.unit,
            expiryDate: s.expiryDate || null,
          };
        });
      return { ...base, rows, cols, used: tubes.length, total: rows * cols, tubes, children: [] };
    }

    const children = childrenOf(node._id).map(build);
    const used = children.reduce((sum, c) => sum + c.used, 0);
    const total = children.reduce((sum, c) => sum + c.total, 0);
    return { ...base, used, total, children };
  };

  let rooms = childrenOf(null).map(build);
  if (req.query.roomId) rooms = rooms.filter(r => r._id === req.query.roomId);

  res.json({
    rooms,
    totals: {
      used: rooms.reduce((s, r) => s + r.used, 0),
      total: rooms.reduce((s, r) => s + r.total, 0),
    },
    generatedAt: new Date().toISOString(),
  });
});

/**
 * GET /api/storage/summary
 * Flat occupancy list for every freezer and box (used / total slots).
 */
router.get('/summary', authenticate, (req, res) => {
  const nodes = getCollection('storageNodes');
  const samples = getCollection('samples');
  const usedInBox = (boxId) => samples.filter(s => s.status === 'Stored' && s.storageLocation?.boxId === boxId).length;

  const boxes = nodes.filter(n => n.type === 'box').map(b => {
    const total = (b.gridRows || 9) * (b.gridCols || 9);
    return { _id: b._id, name: b.name, path: b.path, used: usedInBox(b._id), total };
  });

  // Walk up from each box to find the freezer it belongs to
  const byId = Object.fromEntries(nodes.map(n => [n._id, n]));
  const freezerOf = (node) => {
    let cur = node;
    while (cur && cur.type !== 'freezer') cur = byId[cur.parentId];
    return cur || null;
  };
  const freezers = nodes.filter(n => n.type === 'freezer').map(f => {
    const own = boxes.filter(b => freezerOf(byId[b._id])?._id === f._id);
    return {
      _id: f._id,
      name: f.name,
      temperature: f.temperature,
      used: own.reduce((s, b) => s + b.used, 0),
      total: own.reduce((s, b) => s + b.total, 0),
      boxes: own.length,
    };
  });

  res.json({ freezers, boxes });
});

// PUT update storage node details (Admin only). Type and parent can't change here.
router.put('/nodes/:id', authenticate, forbidViewer, authorizeRoles('Admin'), (req, res) => {
  const nodes = getCollection('storageNodes');
  const node = nodes.find(n => n._id === req.params.id);
  if (!node) {
    return res.status(404).json({ message: 'Storage node not found.' });
  }

  const before = { name: node.name, temperature: node.temperature, notes: node.notes, order: node.order, layout: node.layout };
  const { name, temperature, notes, order, layout } = req.body || {};

  if (name !== undefined) {
    const trimmed = String(name).trim();
    if (!trimmed) return res.status(400).json({ message: 'Name cannot be empty.' });
    node.name = trimmed;
    const parent = nodes.find(n => n._id === node.parentId);
    node.path = parent ? `${parent.path || parent.name} > ${trimmed}` : trimmed;
  }
  if (temperature !== undefined) node.temperature = String(temperature);
  if (notes !== undefined) node.notes = String(notes);
  if (order !== undefined) node.order = sanitizeOrder(order);
  if (layout !== undefined) node.layout = sanitizeLayout(node.type, layout);
  node.updatedAt = new Date().toISOString();

  updateCollection('storageNodes', nodes);

  logAudit({
    action: 'UPDATE_STORAGE_NODE',
    performedBy: req.user.name,
    performedRole: req.user.role,
    entityType: 'StorageNode',
    entityId: node._id,
    details: `${req.user.name} updated ${node.type} ${node.name}`,
    oldData: before,
    newData: { name: node.name, temperature: node.temperature, notes: node.notes, order: node.order, layout: node.layout },
    ip: req.ip
  });

  res.json({ message: 'Storage node updated', node });
});

// POST create storage node (Admin only: Lab owner / PI builds the storage structure)
router.post('/nodes', authenticate, forbidViewer, authorizeRoles('Admin'), (req, res) => {
  const { name, type, parentId, temperature, notes, gridRows, gridCols, order, layout } = req.body;

  if (!name || !type) {
    return res.status(400).json({ message: 'Name and Type are required for storage element.' });
  }

  const validTypes = ['room', 'freezer', 'shelf', 'rack', 'box'];
  if (!validTypes.includes(type)) {
    return res.status(400).json({ message: 'Invalid storage node type.' });
  }

  const nodes = getCollection('storageNodes');
  let pathStr = name;

  if (parentId) {
    const parent = nodes.find(n => n._id === parentId);
    if (parent) {
      pathStr = `${parent.path || parent.name} > ${name}`;
    }
  }

  const prefixMap = { room: 'ROOM', freezer: 'FRZ', shelf: 'SHLF', rack: 'RCK', box: 'BOX' };
  const newNode = {
    _id: `${prefixMap[type] || 'NODE'}-${Date.now().toString(36).toUpperCase()}`,
    name,
    type,
    parentId: parentId || null,
    temperature: temperature || 'Room Temp',
    notes: notes || '',
    path: pathStr,
    gridRows: type === 'box' ? (Number(gridRows) || 9) : undefined,
    gridCols: type === 'box' ? (Number(gridCols) || 9) : undefined,
    capacity: type === 'box' ? (Number(gridRows || 9) * Number(gridCols || 9)) : undefined,
    order: sanitizeOrder(order),
    layout: sanitizeLayout(type, layout),
    createdAt: new Date().toISOString()
  };

  nodes.push(newNode);
  updateCollection('storageNodes', nodes);

  logAudit({
    action: 'CREATE_STORAGE_NODE',
    performedBy: req.user.name,
    performedRole: req.user.role,
    entityType: 'StorageNode',
    entityId: newNode._id,
    details: `${req.user.name} created new ${type}: ${name} (${newNode.path})`,
    newData: newNode,
    ip: req.ip
  });

  res.status(201).json({ message: 'Storage node created successfully', node: newNode });
});

// DELETE storage node (Admin only)
router.delete('/nodes/:id', authenticate, forbidViewer, authorizeRoles('Admin'), (req, res) => {
  const nodes = getCollection('storageNodes');
  const samples = getCollection('samples');

  // Check if box has active samples
  const hasSamples = samples.some(s => s.storageLocation?.boxId === req.params.id && s.status === 'Stored');
  if (hasSamples) {
    return res.status(400).json({
      message: 'Cannot delete storage box while active samples are stored inside. Move samples first.'
    });
  }

  // Check if node has children
  const hasChildren = nodes.some(n => n.parentId === req.params.id);
  if (hasChildren) {
    return res.status(400).json({
      message: 'Cannot delete node that contains child storage elements. Remove inner elements first.'
    });
  }

  const index = nodes.findIndex(n => n._id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ message: 'Storage node not found.' });
  }

  const removed = nodes.splice(index, 1)[0];
  updateCollection('storageNodes', nodes);

  logAudit({
    action: 'DELETE_STORAGE_NODE',
    performedBy: req.user.name,
    performedRole: req.user.role,
    entityType: 'StorageNode',
    entityId: removed._id,
    details: `${req.user.name} removed storage node ${removed.name} (${removed.type})`,
    ip: req.ip
  });

  res.json({ message: 'Storage node removed successfully' });
});

export default router;
