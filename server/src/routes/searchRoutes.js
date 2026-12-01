import express from 'express';
import { getCollection } from '../models/dbAdapter.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

const LIMIT = 6;

// Case-insensitive "does any of these fields contain the query"
function matches(q, ...fields) {
  return fields.some(f => f != null && String(f).toLowerCase().includes(q));
}

// Exact ID matches first, then prefix matches, then the rest
function rank(q, id) {
  const v = String(id || '').toLowerCase();
  if (v === q) return 0;
  if (v.startsWith(q)) return 1;
  return 2;
}

/**
 * GET /api/search?q=...
 * One search across samples, storage locations, experiments and people,
 * used by the command palette (Ctrl/Cmd+K). Returns at most 6 hits per group.
 */
router.get('/', authenticate, (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase().slice(0, 100);
  if (q.length < 2) {
    return res.json({ query: q, samples: [], storage: [], experiments: [], people: [] });
  }

  const samples = getCollection('samples')
    .filter(s => matches(q, s.sampleId, s.name, s.type, s.donorId, s.storagePath, s.status))
    .sort((a, b) => rank(q, a.sampleId) - rank(q, b.sampleId))
    .slice(0, LIMIT)
    .map(s => ({ _id: s._id, sampleId: s.sampleId, name: s.name, type: s.type, status: s.status, storagePath: s.storagePath }));

  const storage = getCollection('storageNodes')
    .filter(n => matches(q, n.name, n.path, n._id))
    .slice(0, LIMIT)
    .map(n => ({ _id: n._id, name: n.name, type: n.type, path: n.path }));

  const experiments = getCollection('experiments')
    .filter(e => matches(q, e.title, e.protocolName, e.author, ...(e.tags || []), ...(e.sampleIds || [])))
    .slice(0, LIMIT)
    .map(e => ({ _id: e._id, title: e.title, protocolName: e.protocolName, date: e.date, status: e.status }));

  const people = getCollection('users')
    .filter(u => matches(q, u.name, u.email, u.department, u.role))
    .slice(0, LIMIT)
    .map(u => ({ _id: u._id, name: u.name, email: u.email, role: u.role, department: u.department }));

  res.json({ query: q, samples, storage, experiments, people });
});

export default router;
