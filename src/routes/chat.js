// chat.js: the chatbot and the contact form (both open to visitors, both rate limited).
const router = require('express').Router();
const { Scheme, Message } = require('../models');
const { v, asyncHandler, profileForEngine } = require('../utils');
const { limiters } = require('../middleware');
const { respond } = require('../services/chatbot');
const L = require('../lists');

// ---- chatbot
router.post('/chat', limiters.chat, asyncHandler(async (req, res) => {
  const message = v.str(req.body.message, 'message', { required: true, max: 500 });
  const schemes = await Scheme.find({ isPublished: true }).lean();
  const { ai, quota } = req.app.locals;
  const key = req.user ? String(req.user._id) : req.ip;
  const out = await respond({
    message, schemes, loggedIn: !!req.user, profile: req.user ? profileForEngine(req.user.profile) : {},
    provider: ai, quotaOk: ai ? quota.take(key) : false, log: tag => console.warn('[chat]', tag)
  });
  res.json({ text: out.text, source: out.source, language: out.language, followUp: out.followUp,
    schemes: out.schemes.map(({ id, name, label }) => ({ id, name, label })), // links are attached by the browser from our own scheme ids
    disclaimer: 'Initial information only. Check the official source before applying.' });
}));

// ---- contact form
router.post('/contact', limiters.contact, asyncHandler(async (req, res) => {
  const doc = {
    name: v.str(req.body.name, 'name', { required: true, max: 100 }), email: v.email(req.body.email),
    topic: v.oneOf(req.body.topic, 'topic', L.TOPICS) || 'general', text: v.str(req.body.text, 'message', { required: true, min: 5, max: 3000 })
  };
  if (req.body.scheme) { const id = v.id(String(req.body.scheme)); if (await Scheme.exists({ _id: id })) doc.schemeId = id; }
  await Message.create(doc);
  res.status(201).json({ ok: true });
}));

module.exports = router;
