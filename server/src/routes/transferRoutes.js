import express from 'express';
import { getCollection, updateCollection } from '../models/dbAdapter.js';
import { authenticate, authorizeRoles, forbidViewer } from '../middleware/auth.js';
import { logAudit } from '../services/auditService.js';

const router = express.Router();

/**
 * Transfer approval workflow
 * --------------------------
 * - Admin (PI) transfers are completed immediately: the sample moves at once.
 * - Researcher / Technician transfers are saved as "Pending Approval". The sample
 *   stays where it is until an Admin approves the request.
 * - Approve: re-checks the destination slot, moves the sample, marks "Completed".
 * - Reject: marks "Rejected"; the sample does not move.
 * Every step is written to the audit log.
 */
export const TRANSFER_STATUS = {
  PENDING: 'Pending Approval',
  COMPLETED: 'Completed',
  REJECTED: 'Rejected',
};

// Returns the sample already occupying the destination slot, if any
function findSlotConflict(samples, movingSample, location) {
  if (!location?.boxId || !location?.position) return null;
  return samples.find(
    s => s._id !== movingSample._id &&
         s.storageLocation?.boxId === location.boxId &&
         s.storageLocation?.position?.toUpperCase() === location.position.toUpperCase() &&
         s.status === 'Stored'
  ) || null;
}

// Moves the sample to the transfer's destination (mutates the sample record)
function applyMove(sample, { newStorageLocation, newStoragePath, targetLocation }) {
  if (newStorageLocation) {
    sample.storageLocation = newStorageLocation;
  }
  sample.storagePath = newStoragePath || targetLocation;
  sample.updatedAt = new Date().toISOString();
}

// GET all transfers
router.get('/', authenticate, (req, res) => {
  const { sampleId, status } = req.query;
  let transfers = getCollection('transfers');

  if (sampleId) {
    transfers = transfers.filter(t => t.sampleId?.toUpperCase() === sampleId.toUpperCase());
  }

  if (status) {
    transfers = transfers.filter(t => t.status === status);
  }

  transfers = [...transfers].sort((a, b) => new Date(b.date) - new Date(a.date));
  res.json(transfers);
});

// POST record new transfer (Admin, Researcher, Technician)
router.post('/', authenticate, forbidViewer, authorizeRoles('Admin', 'Researcher', 'Technician'), (req, res) => {
  const {
    sampleId,
    targetLocation,
    newStorageLocation, // optional updated { roomId, freezerId, shelfId, rackId, boxId, position }
    newStoragePath,
    reason,
    custodian
  } = req.body;

  if (!sampleId || !targetLocation || !reason) {
    return res.status(400).json({
      message: 'Validation failed: Sample ID, Destination Location, and Transfer Reason are required.'
    });
  }

  const samples = getCollection('samples');
  const sample = samples.find(s => s.sampleId === sampleId || s._id === sampleId);

  if (!sample) {
    return res.status(404).json({ message: `Sample ${sampleId} not found.` });
  }

  // Check collision if moving to a specific box position
  const conflict = findSlotConflict(samples, sample, newStorageLocation);
  if (conflict) {
    return res.status(400).json({
      message: `Destination position ${newStorageLocation.position} is already occupied by ${conflict.sampleId} (${conflict.name}).`
    });
  }

  const transfers = getCollection('transfers');
  const isAdmin = req.user.role === 'Admin';

  // Only one open request per sample, so approvals can't fight each other
  if (!isAdmin) {
    const openRequest = transfers.find(t => t.sampleId === sample.sampleId && t.status === TRANSFER_STATUS.PENDING);
    if (openRequest) {
      return res.status(409).json({
        message: `${sample.sampleId} already has a transfer waiting for approval (${openRequest._id}). Ask an admin to approve or reject it first.`
      });
    }
  }

  const sourceLocation = sample.storagePath || 'Previous Location';
  const destination = newStoragePath || targetLocation;

  const newTransfer = {
    _id: 'TRF-' + Date.now().toString(36).toUpperCase(),
    sampleId: sample.sampleId,
    sampleName: sample.name,
    sourceLocation,
    targetLocation: destination,
    movedBy: req.user.name,
    movedRole: req.user.role,
    custodian: custodian || req.user.name,
    reason,
    date: new Date().toISOString(),
    status: isAdmin ? TRANSFER_STATUS.COMPLETED : TRANSFER_STATUS.PENDING,
    approvedBy: isAdmin ? req.user.name : null,
    // Kept so the move can be applied when the request is approved
    ...(isAdmin ? {} : { pendingMove: { newStorageLocation: newStorageLocation || null, newStoragePath: newStoragePath || null, targetLocation } })
  };

  transfers.unshift(newTransfer);
  updateCollection('transfers', transfers);

  if (isAdmin) {
    // Admin moves take effect immediately
    const oldLoc = sample.storagePath;
    applyMove(sample, { newStorageLocation, newStoragePath, targetLocation });
    updateCollection('samples', samples);

    // "Sample 0001 moved from Freezer 1 to Freezer 2 by Anita, reason: experiment"
    logAudit({
      action: 'TRANSFER_SAMPLE',
      performedBy: req.user.name,
      performedRole: req.user.role,
      entityType: 'Transfer',
      entityId: newTransfer._id,
      details: `Sample ${sample.sampleId} moved from ${sourceLocation} to ${destination} by ${req.user.name}, reason: ${reason}`,
      oldData: { location: oldLoc },
      newData: { location: sample.storagePath, custodian: newTransfer.custodian },
      ip: req.ip
    });

    return res.status(201).json({
      message: 'Transfer logged and sample location updated.',
      transfer: newTransfer,
      updatedSample: sample
    });
  }

  logAudit({
    action: 'REQUEST_TRANSFER',
    performedBy: req.user.name,
    performedRole: req.user.role,
    entityType: 'Transfer',
    entityId: newTransfer._id,
    details: `${req.user.name} requested moving sample ${sample.sampleId} from ${sourceLocation} to ${destination}, reason: ${reason}. Waiting for admin approval.`,
    newData: { status: TRANSFER_STATUS.PENDING, destination },
    ip: req.ip
  });

  return res.status(201).json({
    message: 'Transfer sent for approval. The sample will move once an admin approves it.',
    transfer: newTransfer,
    pendingApproval: true
  });
});

// PUT approve transfer (Admin only): applies the move
router.put('/:id/approve', authenticate, authorizeRoles('Admin'), (req, res) => {
  const transfers = getCollection('transfers');
  const transfer = transfers.find(t => t._id === req.params.id);

  if (!transfer) {
    return res.status(404).json({ message: 'Transfer record not found.' });
  }
  if (transfer.status !== TRANSFER_STATUS.PENDING) {
    return res.status(400).json({ message: `Transfer ${transfer._id} is already ${transfer.status.toLowerCase()}.` });
  }

  const samples = getCollection('samples');
  const sample = samples.find(s => s.sampleId === transfer.sampleId);
  if (!sample) {
    return res.status(404).json({ message: `Sample ${transfer.sampleId} no longer exists, so this transfer can't be approved. Reject it instead.` });
  }

  const move = transfer.pendingMove || { targetLocation: transfer.targetLocation };

  // The destination slot may have been filled since the request was made
  const conflict = findSlotConflict(samples, sample, move.newStorageLocation);
  if (conflict) {
    return res.status(409).json({
      message: `Position ${move.newStorageLocation.position} is now occupied by ${conflict.sampleId} (${conflict.name}). Reject this request or free the slot first.`
    });
  }

  const oldLoc = sample.storagePath;
  applyMove(sample, move);
  updateCollection('samples', samples);

  transfer.status = TRANSFER_STATUS.COMPLETED;
  transfer.approvedBy = req.user.name;
  transfer.approvedAt = new Date().toISOString();
  // Record where the sample actually came from at the moment it moved
  transfer.sourceLocation = oldLoc || transfer.sourceLocation;
  delete transfer.pendingMove;
  updateCollection('transfers', transfers);

  logAudit({
    action: 'APPROVE_TRANSFER',
    performedBy: req.user.name,
    performedRole: req.user.role,
    entityType: 'Transfer',
    entityId: transfer._id,
    details: `${req.user.name} approved transfer ${transfer._id}: sample ${transfer.sampleId} moved from ${oldLoc} to ${sample.storagePath} (requested by ${transfer.movedBy})`,
    oldData: { location: oldLoc, status: TRANSFER_STATUS.PENDING },
    newData: { location: sample.storagePath, status: TRANSFER_STATUS.COMPLETED },
    ip: req.ip
  });

  res.json({ message: 'Transfer approved and sample moved.', transfer, updatedSample: sample });
});

// PUT reject transfer (Admin only): the sample stays where it is
router.put('/:id/reject', authenticate, authorizeRoles('Admin'), (req, res) => {
  const transfers = getCollection('transfers');
  const transfer = transfers.find(t => t._id === req.params.id);

  if (!transfer) {
    return res.status(404).json({ message: 'Transfer record not found.' });
  }
  if (transfer.status !== TRANSFER_STATUS.PENDING) {
    return res.status(400).json({ message: `Transfer ${transfer._id} is already ${transfer.status.toLowerCase()}.` });
  }

  const note = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 500) : '';

  transfer.status = TRANSFER_STATUS.REJECTED;
  transfer.rejectedBy = req.user.name;
  transfer.rejectedAt = new Date().toISOString();
  if (note) transfer.rejectionReason = note;
  delete transfer.pendingMove;
  updateCollection('transfers', transfers);

  logAudit({
    action: 'REJECT_TRANSFER',
    performedBy: req.user.name,
    performedRole: req.user.role,
    entityType: 'Transfer',
    entityId: transfer._id,
    details: `${req.user.name} rejected transfer ${transfer._id} for sample ${transfer.sampleId} (requested by ${transfer.movedBy})${note ? `: ${note}` : ''}. The sample was not moved.`,
    oldData: { status: TRANSFER_STATUS.PENDING },
    newData: { status: TRANSFER_STATUS.REJECTED },
    ip: req.ip
  });

  res.json({ message: 'Transfer rejected. The sample was not moved.', transfer });
});

export default router;
