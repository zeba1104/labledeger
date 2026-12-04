import React, { useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FlaskConical,
  Mail,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
  User
} from 'lucide-react';
import { api } from '../services/api';
import { Button } from './ui';

const TOPICS = [
  'Request a Demo',
  'General Inquiry',
  'Lab Onboarding',
  'QR & Cryo Setup',
  'Compliance & Audit'
];

const SUPPORT_CARDS = [
  {
    icon: Clock,
    title: 'Response SLA',
    badge: '< 24 Hours',
    detail: 'Mon–Fri, 08:00–18:00 IST. Priority onboarding support for active research teams and biobanks.'
  },
  {
    icon: FlaskConical,
    title: 'Cryo & QR Calibration',
    badge: 'Guided Setup',
    detail: 'Need help mapping your -80°C freezers or configuring custom LAB-YYYY-XXXX prefixes? Our team helps you configure it.'
  },
  {
    icon: ShieldCheck,
    title: 'Compliance & Security',
    badge: 'GLP Ready',
    detail: 'Questions about append-only audit exports, role permissions, or MongoDB Atlas deployment architecture.'
  }
];

export default function ContactUsView({ onBackHome }) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    organization: '',
    topic: 'General Inquiry',
    message: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const supportEmail = 'zeba.zaveri57@gmail.com';

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(supportEmail);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2200);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError('Please enter a valid work or lab email address.');
      return;
    }
    if (form.message.trim().length < 5) {
      setError('Please share a brief message (at least 5 characters).');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.submitContact(form);
      setSubmitted({
        ticketId: res.ticketId,
        name: form.name.trim(),
        email: form.email.trim(),
        topic: form.topic
      });
      setForm({
        name: '',
        email: '',
        organization: '',
        topic: 'General Inquiry',
        message: ''
      });
    } catch (err) {
      setError(err.message || 'Could not send your message. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 animate-fade-in">
      {/* Top back link */}
      <div className="pt-8">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-brand-600 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded-md px-1.5 py-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to overview</span>
        </button>
      </div>

      {/* Main 2-column layout */}
      <section className="relative pt-8 sm:pt-12 grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        <div
          className="pointer-events-none absolute -top-12 right-0 w-[440px] h-[440px] rounded-full bg-[radial-gradient(circle,rgba(225,29,72,0.08)_0%,transparent_70%)] blur-2xl -z-10"
          aria-hidden="true"
        />

        {/* Left Column: Contact Details & Interactive Info Cards */}
        <div className="lg:col-span-5 space-y-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 border border-brand-200/80 text-brand-700 text-xs font-medium shadow-xs">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="animate-radar absolute inline-flex h-full w-full rounded-full bg-brand-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-brand-600" />
              </span>
              <span>Contact &amp; Request a Demo</span>
            </div>

            <h1 className="mt-4 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-[1.1]">
              Get in touch with{' '}
              <span className="bg-gradient-to-r from-brand-600 via-rose-500 to-brand-700 bg-clip-text text-transparent">
                our biobank team
              </span>
            </h1>

            <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed">
              Have questions about cryogenic hierarchy setup, QR label printing, or regulatory audit trails? Send us a
              note and your inquiry will be logged directly in our backend with an instant reference ID.
            </p>
          </div>

          {/* Direct Email Copy Card */}
          <div className="group relative rounded-2xl border border-slate-200 bg-white p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-brand-200/90 motion-reduce:hover:translate-y-0">
            <span
              className="absolute top-0 inset-x-0 h-[3px] rounded-t-2xl bg-gradient-to-r from-brand-600 to-rose-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
              aria-hidden="true"
            />
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-brand-50 border border-brand-100 text-brand-600 flex items-center justify-center group-hover:bg-brand-600 group-hover:text-white transition-colors flex-shrink-0">
                  <Mail className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-[0.06em] text-slate-400">Direct Email</p>
                  <p className="font-mono text-xs sm:text-sm font-semibold text-slate-900 truncate">{supportEmail}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 bg-slate-50 text-slate-700 hover:bg-brand-50 hover:text-brand-700 hover:border-brand-200 transition-all active:scale-95 flex-shrink-0"
              >
                {copiedEmail ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Interactive Support Cards */}
          <div className="space-y-3.5">
            {SUPPORT_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="group rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-md hover:border-brand-200/80 motion-reduce:hover:translate-y-0"
                >
                  <div className="flex items-start gap-3.5">
                    <span className="w-9 h-9 rounded-xl bg-brand-50 border border-brand-100 text-brand-600 flex items-center justify-center group-hover:scale-105 group-hover:bg-brand-600 group-hover:text-white transition-all flex-shrink-0">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-display text-sm font-bold text-slate-900 group-hover:text-brand-700 transition-colors">
                          {card.title}
                        </h2>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-brand-50 text-brand-700 border border-brand-200/70">
                          {card.badge}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">{card.detail}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Interactive Contact Form */}
        <div className="lg:col-span-7">
          <div className="relative rounded-3xl border border-slate-200 bg-white shadow-sm hover:shadow-xl transition-shadow duration-300 overflow-hidden">
            {/* Top crimson accent strip */}
            <div className="h-1.5 w-full bg-gradient-to-r from-brand-600 via-rose-500 to-brand-700" aria-hidden="true" />

            {submitted ? (
              <div className="p-8 sm:p-10 text-center space-y-5 animate-fade-in">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto shadow-xs">
                  <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
                </div>
                <div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-mono text-xs font-semibold">
                    Ticket {submitted.ticketId}
                  </span>
                  <h2 className="mt-3 font-display text-2xl font-bold text-slate-900">
                    Inquiry received, {submitted.name}
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                    Your <span className="font-semibold text-slate-800">{submitted.topic}</span> message has been saved
                    to our ledger. We will reply to <span className="font-mono text-slate-800">{submitted.email}</span>{' '}
                    shortly.
                  </p>
                </div>
                <div className="pt-2 flex flex-wrap justify-center gap-3">
                  <Button variant="primary" onClick={() => setSubmitted(null)}>
                    Send another message
                  </Button>
                  <Button onClick={onBackHome}>Back to overview</Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5" noValidate>
                <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900">Send us a message</h2>
                    <p className="text-xs text-slate-500 mt-0.5">All inquiries are persisted and assigned a tracking ID.</p>
                  </div>
                  <Sparkles className="w-5 h-5 text-brand-500 flex-shrink-0" aria-hidden="true" />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-danger-50 border border-danger-200 text-danger-700 text-xs font-medium"
                  >
                    {error}
                  </div>
                )}

                {/* Topic Selector Chips */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">Inquiry Topic</label>
                  <div className="flex flex-wrap gap-2">
                    {TOPICS.map((t) => {
                      const active = form.topic === t;
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setForm((f) => ({ ...f, topic: t }))}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 ${
                            active
                              ? 'bg-brand-600 text-white border-brand-600 shadow-sm shadow-brand-600/20'
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-brand-50 hover:text-brand-700 hover:border-brand-200'
                          }`}
                        >
                          {t}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Name + Email */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="group">
                    <label htmlFor="contact-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Full Name <span className="text-brand-600">*</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 group-focus-within:text-brand-600 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="contact-name"
                        type="text"
                        required
                        value={form.name}
                        onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                        placeholder="Dr. Anita Rao"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50/70 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 hover:bg-white focus:bg-white focus:outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 transition-all duration-200"
                      />
                    </div>
                  </div>

                  <div className="group">
                    <label htmlFor="contact-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Work / Lab Email <span className="text-brand-600">*</span>
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 group-focus-within:text-brand-600 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="contact-email"
                        type="email"
                        required
                        value={form.email}
                        onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                        placeholder="anita.rao@institute.edu"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50/70 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 hover:bg-white focus:bg-white focus:outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 transition-all duration-200"
                      />
                    </div>
                  </div>
                </div>

                {/* Organization */}
                <div className="group">
                  <label htmlFor="contact-org" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Laboratory / Institution
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 group-focus-within:text-brand-600 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="contact-org"
                      type="text"
                      value={form.organization}
                      onChange={(e) => setForm((f) => ({ ...f, organization: e.target.value }))}
                      placeholder="Genomics Core Facility, Room 104"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50/70 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 hover:bg-white focus:bg-white focus:outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 transition-all duration-200"
                    />
                  </div>
                </div>

                {/* Message */}
                <div className="group">
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="contact-message" className="block text-xs font-semibold text-slate-700">
                      How can we help? <span className="text-brand-600">*</span>
                    </label>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {form.message.length} / 1000
                    </span>
                  </div>
                  <div className="relative">
                    <MessageSquare className="w-4 h-4 text-slate-400 group-focus-within:text-brand-600 transition-colors absolute left-3.5 top-3.5 pointer-events-none" />
                    <textarea
                      id="contact-message"
                      rows={4}
                      maxLength={1000}
                      required
                      value={form.message}
                      onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                      placeholder="Tell us about your sample volume, freezer setup, or compliance requirements..."
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50/70 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 hover:bg-white focus:bg-white focus:outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 transition-all duration-200 resize-y"
                    />
                  </div>
                </div>

                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-[11px] text-slate-400">
                    Protected by TLS · Saved directly to LabLedger Registry
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-shimmer inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-brand-600 to-rose-600 hover:from-brand-700 hover:to-rose-700 shadow-md shadow-brand-600/20 hover:shadow-lg hover:shadow-brand-600/30 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 disabled:opacity-60 disabled:pointer-events-none"
                  >
                    {submitting ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Sending…</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Send message</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
