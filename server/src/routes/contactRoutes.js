import express from 'express';
import { getCollection, updateCollection } from '../models/dbAdapter.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { sendContactInquiryMail } from '../services/mailService.js';

const router = express.Router();

// POST /api/contact — public inquiry submission from the onboarding Contact Us page
router.post('/', async (req, res) => {
  try {
    const { name, email, organization, topic, message } = req.body || {};

    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Please enter your name.' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    if (!message || message.trim().length < 5) {
      return res.status(400).json({ message: 'Please enter a message (at least 5 characters).' });
    }

    const contacts = getCollection('contacts') || [];
    const year = new Date().getFullYear();
    const seq = String(contacts.length + 1).padStart(4, '0');
    const ticketId = `INQ-${year}-${seq}`;

    const entry = {
      _id: `CNT-${Date.now()}`,
      ticketId,
      name: name.trim().slice(0, 120),
      email: email.trim().toLowerCase().slice(0, 160),
      organization: (organization || '').trim().slice(0, 160),
      topic: (topic || 'General Inquiry').trim().slice(0, 80),
      message: message.trim().slice(0, 1000),
      status: 'Received',
      createdAt: new Date().toISOString()
    };

    contacts.unshift(entry);
    updateCollection('contacts', contacts);

    // Fire email notification without failing the request if SMTP is in simulated/offline mode
    await sendContactInquiryMail(entry).catch(() => null);

    return res.status(201).json({
      message: 'Thank you! Your inquiry has been recorded and routed to the LabLedger team.',
      ticketId,
      contact: entry
    });
  } catch (err) {
    console.error('Contact submission error:', err);
    return res.status(500).json({ message: 'Unable to submit your inquiry right now. Please try again.' });
  }
});

// GET /api/contact — Admin-only list of received inquiries
router.get('/', authenticate, authorizeRoles('Admin'), (req, res) => {
  const contacts = getCollection('contacts') || [];
  res.json(contacts);
});

export default router;
