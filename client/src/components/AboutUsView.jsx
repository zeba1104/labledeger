import React, { Suspense, lazy } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Building2,
  CheckCircle2,
  Database,
  FlaskConical,
  HelpCircle,
  History,
  Layers,
  Lock,
  LogIn,
  Microscope,
  QrCode,
  ShieldCheck,
  Sparkles,
  TestTubes
} from 'lucide-react';
import { Button } from './ui';
import aboutCryoLabImg from '../assets/about-cryo-lab.jpg';

const AboutLabScene = lazy(() => import('./three/AboutLabScene'));

const STATS = [
  { value: '5 levels', label: 'Room → Freezer → Shelf → Rack → Box → Slot hierarchy' },
  { value: '4 roles', label: 'Strict permissions for PI, Researcher, Technician & Auditor' },
  { value: '7-day', label: 'Automated daily expiry surveillance & owner email alerts' },
  { value: '100%', label: 'Append-only audit trail for every edit and custody transfer' }
];

const AUDIENCES = [
  {
    icon: Microscope,
    title: 'Academic & University Labs',
    description:
      'Keep shared -80°C freezers organized across rotating PhD students, postdocs, and visiting researchers without losing track of legacy aliquots.'
  },
  {
    icon: TestTubes,
    title: 'Biotech & Pre-Clinical Teams',
    description:
      'Link every PCR assay, DNA extraction, and sequencing run directly to the exact batch IDs and concentrations used in the experiment.'
  },
  {
    icon: Building2,
    title: 'Clinical Biobanks & Repositories',
    description:
      'Enforce custodian sign-off on every sample relocation and export timestamped CSV/JSON audit logs for regulatory inspection.'
  }
];

const PILLARS = [
  {
    icon: FlaskConical,
    title: 'Zero paper binders',
    description:
      'Built to replace fragmented spreadsheets and handwritten freezer logs with one searchable, structured specimen ledger.'
  },
  {
    icon: Layers,
    title: '5-level cryo precision',
    description:
      'Every aliquot maps down to Room, Freezer, Shelf, Rack, Box, and exact grid slot so technicians never hunt blindly in ultra-low storage.'
  },
  {
    icon: ShieldCheck,
    title: 'Append-only accountability',
    description:
      'Transfers require custodian sign-off and every edit, quantity update, and protocol link is recorded in an immutable audit trail.'
  }
];

const STACK = [
  {
    icon: Database,
    label: 'MongoDB Atlas',
    detail: 'Encrypted cloud persistence with real-time specimen, transfer, and storage synchronization.'
  },
  {
    icon: QrCode,
    label: '2D QR Barcoding',
    detail: 'Auto-generated LAB-YYYY-XXXX identifiers and printable cryotube label sheets.'
  },
  {
    icon: History,
    label: 'GLP Audit Trail',
    detail: 'Chronological change log with actor, timestamp, action delta, and one-click CSV/JSON export.'
  },
  {
    icon: Bell,
    label: 'Expiry Surveillance',
    detail: 'Daily scheduled node-cron checks flag expiring reagents and notify sample owners via email.'
  },
  {
    icon: Lock,
    label: 'JWT Role Isolation',
    detail: 'Server-enforced permissions separating Admin (PI), Researcher, Technician, and Read-Only Auditor.'
  },
  {
    icon: Sparkles,
    label: 'Interactive 3D Lab',
    detail: 'Studio-lit WebGL cryo box inspection, slot picking, and hierarchical storage exploration.'
  }
];

const FAQS = [
  {
    q: 'Do we need special barcode hardware to use LabLedger?',
    a: 'No. Any standard office laser or thermal label printer can print QR label sheets directly from the Sample Registry, and any phone or laptop camera can scan them.'
  },
  {
    q: 'Can technicians or students delete audit history?',
    a: 'Never. The audit log is append-only at the API and database level. Even Principal Investigators (Admin) have every action recorded with timestamps.'
  },
  {
    q: 'How does the 5-level storage map work?',
    a: 'Admins define Rooms, Freezers, Shelves, Racks, and Grid Boxes (such as 9×9 or 8×12). Researchers and technicians can then place samples directly into open coordinates.'
  },
  {
    q: 'How can our team evaluate LabLedger quickly?',
    a: 'Use the 1-Click Demo Login inside the Sign In modal to switch between Admin, Researcher, Technician, and Auditor views immediately.'
  }
];

export default function AboutUsView({ user, onOpenLogin, onEnterWorkspace, onBackHome }) {
  return (
    <div className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 animate-fade-in">
      {/* Top breadcrumb / back control */}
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

      {/* 3D About Hero */}
      <section className="relative py-10 sm:py-16 grid md:grid-cols-2 gap-10 lg:gap-14 items-center">
        <div
          className="pointer-events-none absolute -top-10 right-0 w-[420px] h-[420px] rounded-full bg-[radial-gradient(circle,rgba(225,29,72,0.09)_0%,transparent_70%)] blur-2xl -z-10"
          aria-hidden="true"
        />

        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 border border-brand-200/80 text-brand-700 text-xs font-medium shadow-xs">
            <span className="w-2 h-2 rounded-full bg-brand-600" aria-hidden="true" />
            <span>About LabLedger</span>
          </div>

          <h1 className="mt-4 font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.08]">
            Built for laboratories that{' '}
            <span className="bg-gradient-to-r from-brand-600 via-rose-500 to-brand-700 bg-clip-text text-transparent">
              cannot lose a sample
            </span>
          </h1>

          <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
            LabLedger started with a simple observation: research teams spend too much time reconciling spreadsheets,
            deciphering freezer maps, and reconstructing who moved a tube months later.
          </p>
          <p className="mt-3 text-sm sm:text-base text-slate-500 leading-relaxed max-w-xl">
            We combine a clean clinical logbook, role-based chain-of-custody approvals, automated expiry alerts, and
            interactive 3D spatial views so every specimen stays traceable from intake to final assay.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            {user ? (
              <Button variant="primary" size="lg" iconRight={ArrowRight} onClick={onEnterWorkspace}>
                Enter workspace
              </Button>
            ) : (
              <Button variant="primary" size="lg" icon={LogIn} onClick={onOpenLogin}>
                Sign in with email
              </Button>
            )}
            <Button size="lg" onClick={onBackHome}>
              Explore features
            </Button>
          </div>
        </div>

        {/* Steady Studio-Lit 3D Cryo Box Showcase */}
        <div className="relative h-[340px] sm:h-[380px] lg:h-[430px] rounded-3xl border border-slate-200/90 bg-gradient-to-br from-white/80 via-brand-50/20 to-slate-50/80 shadow-sm overflow-hidden">
          <Suspense
            fallback={
              <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-400">
                Loading 3D cryo box…
              </div>
            }
          >
            <AboutLabScene className="absolute inset-0" />
          </Suspense>

          <div className="pointer-events-none absolute bottom-3.5 left-4 right-4 flex items-center justify-between text-[11px] font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/85 backdrop-blur-sm border border-slate-200/80 shadow-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-600" />
              <span>Drag to orbit · Click any tube to open</span>
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white/85 backdrop-blur-sm border border-slate-200/80 shadow-xs font-mono text-[10px]">
              -80°C · 5 × 7 Matrix
            </span>
          </div>
        </div>
      </section>

      {/* Metrics Strip */}
      <section aria-label="LabLedger highlights" className="border-y border-slate-200">
        <div className="grid grid-cols-2 lg:grid-cols-4">
          {STATS.map((s, i) => (
            <div
              key={s.value}
              className={`py-7 px-3 sm:px-6 ${i % 2 === 1 ? 'border-l border-slate-200' : ''} ${i >= 2 ? 'border-t lg:border-t-0 border-slate-200' : ''} ${i === 2 ? 'lg:border-l' : ''}`}
            >
              <p className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 tabular-nums">{s.value}</p>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-500 leading-snug">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Our Story & Editorial Lab Photo */}
      <section aria-labelledby="story-heading" className="py-14 sm:py-18 grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <div className="lg:col-span-6">
          <div className="rounded-3xl overflow-hidden border border-slate-200/90 bg-white shadow-sm">
            <img
              src={aboutCryoLabImg}
              alt="Researcher inspecting a barcode-labeled cryogenic sample rack beside a -80°C ultra-low freezer"
              className="w-full h-[280px] sm:h-[360px] object-cover"
              loading="lazy"
            />
            <div className="px-5 py-3.5 bg-slate-50/90 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Cryogenic sample verification &amp; cold-chain intake</span>
              <span className="font-mono text-[11px] text-brand-700 font-semibold">-80°C Suite</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-brand-600">Why we built LabLedger</p>
          <h2 id="story-heading" className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Clarity between complex enterprise LIMS and fragile spreadsheets
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Most small and mid-sized laboratories face an awkward choice: adopt bloated, six-figure enterprise LIMS suites
            that take months to configure, or rely on shared spreadsheets where a single overwritten cell erases months of
            freezer history.
          </p>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            LabLedger was designed to give Principal Investigators, molecular biologists, lab technicians, and compliance
            auditors an intuitive digital logbook that works on day one—complete with printable QR labels, 5-level storage
            coordinates, chain-of-custody approvals, and linked assay notes.
          </p>
          <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-medium text-slate-700">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" aria-hidden="true" />
              <span>Instant lookup via tube QR scan</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" aria-hidden="true" />
              <span>Exportable CSV &amp; JSON audit logs</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" aria-hidden="true" />
              <span>Automated 7-day expiry notifications</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" aria-hidden="true" />
              <span>Light &amp; dark lab environment themes</span>
            </div>
          </div>
        </div>
      </section>

      {/* Who Uses LabLedger */}
      <section aria-labelledby="audiences-heading" className="py-12 sm:py-16 border-t border-slate-200">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-brand-600">Who it is for</p>
          <h2 id="audiences-heading" className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Built for teams managing real biological inventory
          </h2>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-5">
          {AUDIENCES.map((a) => {
            const Icon = a.icon;
            return (
              <article
                key={a.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-brand-200/80 motion-reduce:hover:translate-y-0"
              >
                <span className="w-10 h-10 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center text-brand-600">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-display text-base font-bold text-slate-900">{a.title}</h3>
                <p className="mt-2 text-sm text-slate-500 leading-relaxed">{a.description}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Mission Pillars */}
      <section aria-labelledby="pillars-heading" className="py-12 sm:py-16 border-t border-slate-200">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-brand-600">Our philosophy</p>
          <h2 id="pillars-heading" className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Three principles behind every screen
          </h2>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-5">
          {PILLARS.map((p) => {
            const Icon = p.icon;
            return (
              <article
                key={p.title}
                className="group relative rounded-2xl border border-slate-200 bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-brand-200/80 motion-reduce:hover:translate-y-0"
              >
                <span className="w-10 h-10 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center text-brand-600 group-hover:bg-brand-600 group-hover:text-white transition-colors">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-display text-base font-bold text-slate-900">{p.title}</h3>
                <p className="mt-2 text-sm text-slate-500 leading-relaxed">{p.description}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Architecture & Standards */}
      <section aria-labelledby="stack-heading" className="py-12 sm:py-16 border-t border-slate-200">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-brand-600">Architecture &amp; compliance</p>
          <h2 id="stack-heading" className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Engineered for clinical reliability
          </h2>
        </div>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {STACK.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
                <div className="flex items-center gap-2 text-brand-600">
                  <Icon className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                  <span className="font-display text-sm font-bold text-slate-900">{item.label}</span>
                </div>
                <p className="mt-2 text-xs text-slate-600 leading-relaxed">{item.detail}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq-heading" className="py-12 sm:py-16 border-t border-slate-200">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-brand-600">Questions</p>
          <h2 id="faq-heading" className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Frequently asked questions
          </h2>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-5">
          {FAQS.map((f) => (
            <div key={f.q} className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex items-start gap-2.5">
                <HelpCircle className="w-4 h-4 text-brand-600 mt-0.5 flex-shrink-0" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900">{f.q}</h3>
                  <p className="mt-2 text-xs sm:text-sm text-slate-500 leading-relaxed">{f.a}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <div>
              <p className="font-display text-sm font-bold text-slate-900">Role-isolated access for 4 lab personas</p>
              <p className="text-xs text-slate-500">Admin (PI), Researcher, Technician, and Read-Only Compliance Auditor.</p>
            </div>
          </div>
          {!user && (
            <Button variant="primary" size="sm" icon={LogIn} onClick={onOpenLogin} className="flex-shrink-0">
              Try 1-click demo login
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}
