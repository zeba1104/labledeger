import React, { Suspense, lazy, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  Bell,
  BookOpen,
  Box,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Cuboid,
  Database,
  Dna,
  FileDown,
  FileText,
  FlaskConical,
  History,
  KeyRound,
  Layers,
  Lock,
  LogIn,
  Microscope,
  QrCode,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  TestTubes,
  Users
} from 'lucide-react';
import { OrbitControls, ContactShadows } from '@react-three/drei';
import { Button, RoleBadge } from '../ui';
import { Canvas3D, StudioLights, useSceneColors, useReducedMotion } from '../three/core';
import CryoBoxModel from '../three/CryoBoxModel';

const VirtualLabScene = lazy(() => import('../three/virtualLab/VirtualLabScene'));
const SampleTube3D = lazy(() => import('../three/SampleTube3D'));

function PageWrapper({ eyebrow, title, accent, description, onBackHome, children }) {
  return (
    <div className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 animate-fade-in">
      <div className="pt-8">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-brand-600 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded-md px-1.5 py-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Home</span>
        </button>
      </div>

      <section className="pt-8 sm:pt-10 pb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 border border-brand-200/80 text-brand-700 text-xs font-medium shadow-xs">
          <span className="w-2 h-2 rounded-full bg-brand-600" aria-hidden="true" />
          <span>{eyebrow}</span>
        </div>
        <h1 className="mt-4 font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.08] max-w-3xl">
          {title}{' '}
          {accent && (
            <span className="bg-gradient-to-r from-brand-600 via-rose-500 to-brand-700 bg-clip-text text-transparent">
              {accent}
            </span>
          )}
        </h1>
        {description && (
          <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">{description}</p>
        )}
      </section>

      {children}
    </div>
  );
}

/* Reusable mini 3D Cryo Rack viewer for Features & Industries */
function InteractiveRack3D({ tubes, rows = 4, cols = 6, ariaLabel }) {
  const colors = useSceneColors();
  const reduced = useReducedMotion();
  return (
    <Canvas3D
      className="w-full h-full"
      ariaLabel={ariaLabel}
      frameloop="demand"
      camera={{ position: [4.8, 5.8, 8.6], fov: 30 }}
    >
      <StudioLights isDark={colors.isDark} />
      <group rotation={[0.04, -0.48, 0]}>
        <CryoBoxModel
          rows={rows}
          cols={cols}
          tubes={tubes}
          colors={colors}
          openOnClick
          reduced={reduced}
          position={[0, -0.45, 0]}
          scale={0.95}
        />
      </group>
      <OrbitControls enableZoom={false} enablePan={false} enableDamping dampingFactor={0.08} minPolarAngle={0.35} maxPolarAngle={Math.PI / 2.15} />
      <ContactShadows position={[0, -0.48, 0]} opacity={colors.isDark ? 0.5 : 0.28} scale={14} blur={2.4} far={4} resolution={256} />
    </Canvas3D>
  );
}

/* ============================================================================
 * 2. FEATURES PAGE
 * ============================================================================ */
const FEATURE_LIST = [
  { icon: QrCode, title: 'Auto-Generated Sample IDs & QR Labels', badge: 'LAB-YYYY-XXXX', desc: 'Every registered specimen gets a sequential ID and printable high-density QR label for instant mobile or webcam scanning.' },
  { icon: Cuboid, title: '5-Level Cryogenic Storage Map', badge: 'Interactive 3D', desc: 'Drill down from Room → Freezer → Shelf → Rack → Box → exact Slot coordinate with live occupancy heatmaps.' },
  { icon: ArrowRightLeft, title: 'Chain-of-Custody Transfer Approvals', badge: 'Admin Sign-Off', desc: 'Track every physical movement between freezers or custodians with source, destination, reason, and approval status.' },
  { icon: FileText, title: 'Experiment & Assay Linkage', badge: 'Protocol Sync', desc: 'Attach PCR assays, DNA extractions, and sequencing runs directly to the exact specimen IDs consumed.' },
  { icon: Bell, title: 'Automated Expiry Surveillance', badge: 'Daily Cron', desc: 'Automated daily checks flag reagents approaching maximum storage viability and email specimen owners 7 days ahead.' },
  { icon: History, title: 'Append-Only Audit Trail', badge: 'CSV / JSON Export', desc: 'Every creation, aliquot edit, transfer, and role change is permanently logged with actor, timestamp, and delta.' }
];

const FEATURE_TUBES = [
  [0, 0, 'Blood'], [0, 1, 'Plasma'], [0, 3, 'DNA'], [0, 5, 'RNA'],
  [1, 0, 'Serum'], [1, 2, 'Enzyme'], [1, 4, 'Cell Culture'], [1, 5, 'Proteins'],
  [2, 1, 'Blood'], [2, 3, 'Saliva'], [2, 4, 'Tissue'],
  [3, 0, 'DNA'], [3, 2, 'RNA'], [3, 5, 'Serum']
].map(([row, col, type], i) => ({ _id: `ft-${i}`, row, col, type }));

export function FeaturesPage({ onBackHome, onNavigate, onOpenLogin }) {
  return (
    <PageWrapper
      eyebrow="Platform Capabilities"
      title="Everything your laboratory needs to"
      accent="track every specimen"
      description="Explore the core modules of LabLedger—from automated QR barcoding and 3D cryogenic storage grids to chain-of-custody approvals and regulatory audit exports."
      onBackHome={onBackHome}
    >
      <div className="grid lg:grid-cols-12 gap-8 items-center mb-14">
        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-2xl font-bold text-slate-900">Built around real bench workflows</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Click any color-coded borosilicate tube in the 3D cryo rack to uncap it and inspect its cryogenic mist, or drag to orbit around the matrix.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button variant="primary" iconRight={ArrowRight} onClick={() => onNavigate('lab-3d')}>
              Open full 3D Lab
            </Button>
            <Button onClick={() => onNavigate('contact')}>Request a Demo</Button>
          </div>
        </div>
        <div className="lg:col-span-7 relative h-[320px] sm:h-[360px] rounded-3xl border border-slate-200 bg-gradient-to-br from-white via-brand-50/20 to-slate-50 shadow-sm overflow-hidden">
          <InteractiveRack3D tubes={FEATURE_TUBES} rows={4} cols={6} ariaLabel="Interactive 3D cryo rack showing sample types" />
          <div className="pointer-events-none absolute bottom-3 left-4 px-2.5 py-1 rounded-full bg-white/90 border border-slate-200 text-[11px] font-medium text-slate-600 shadow-xs">
            Drag to orbit · Click any tube to open
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-12">
        {FEATURE_LIST.map((f) => {
          const Icon = f.icon;
          return (
            <article key={f.title} className="group rounded-2xl border border-slate-200 bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-brand-200/80">
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="w-10 h-10 rounded-xl bg-brand-50 border border-brand-100 text-brand-600 flex items-center justify-center group-hover:bg-brand-600 group-hover:text-white transition-colors">
                  <Icon className="w-5 h-5" />
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 font-mono">{f.badge}</span>
              </div>
              <h3 className="font-display text-base font-bold text-slate-900">{f.title}</h3>
              <p className="mt-2 text-sm text-slate-500 leading-relaxed">{f.desc}</p>
            </article>
          );
        })}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <p className="font-display text-base font-bold text-slate-900">Ready to test these features live?</p>
          <p className="text-xs text-slate-500 mt-0.5">Sign in with any 1-Click Demo Role or request a guided team walkthrough.</p>
        </div>
        <div className="flex gap-2.5">
          <Button variant="primary" icon={LogIn} onClick={onOpenLogin}>Sign in</Button>
          <Button onClick={() => onNavigate('how-it-works')}>See How It Works</Button>
        </div>
      </div>
    </PageWrapper>
  );
}

/* ============================================================================
 * 3. HOW IT WORKS PAGE
 * ============================================================================ */
const WORKFLOW_STAGES = [
  { num: 1, title: 'Register & Label', type: 'Blood', qty: '10 ml', status: 'Registered', desc: 'Log specimen metadata, donor/batch ID, and expiry date. LabLedger auto-assigns LAB-2026-XXXX and generates a printable QR code.' },
  { num: 2, title: 'Place in 5-Level Storage', type: 'DNA', qty: '80 µl', status: 'Stored', desc: 'Pick an open slot inside Room → Freezer → Shelf → Rack → Box using the interactive 3D storage map.' },
  { num: 3, title: 'Track Chain of Custody', type: 'Plasma', qty: '60 µl', status: 'In Transit', desc: 'Request a relocation between freezers or researchers. Admins approve moves before the audit chain updates.' },
  { num: 4, title: 'Link Experiment Notes', type: 'RNA', qty: '40 µl', status: 'Assay Linked', desc: 'Record PCR, sequencing, or cell culture protocols and link the exact specimen IDs consumed.' },
  { num: 5, title: 'Verify Immutable Audit', type: 'Serum', qty: '25 µl', status: 'Audited', desc: 'Inspect the complete chronological history for any sample in 10 seconds and export CSV/JSON reports for review.' }
];

export function HowItWorksPage({ onBackHome, onNavigate }) {
  const [stepIdx, setStepIdx] = useState(0);
  const current = WORKFLOW_STAGES[stepIdx];

  const previewSample = useMemo(() => ({
    sampleId: `LAB-2026-000${current.num}`,
    type: current.type,
    quantity: parseInt(current.qty, 10),
    initialQuantity: 100
  }), [current]);

  return (
    <PageWrapper
      eyebrow="End-to-End Lifecycle"
      title="How a sample moves through"
      accent="LabLedger"
      description="Click any stage below to watch the 3D specimen tube update across its forensic lifecycle—from initial intake barcoding to regulatory audit."
      onBackHome={onBackHome}
    >
      <div className="grid lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-3">
          {WORKFLOW_STAGES.map((s, idx) => {
            const active = idx === stepIdx;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => setStepIdx(idx)}
                className={`w-full text-left p-5 rounded-2xl border transition-all duration-200 flex items-start gap-4 ${
                  active
                    ? 'bg-brand-50/70 border-brand-300 shadow-sm'
                    : 'bg-white border-slate-200 hover:border-brand-200 hover:bg-slate-50/60'
                }`}
              >
                <span className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center flex-shrink-0 transition-colors ${
                  active ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}>
                  {s.num}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-base font-bold text-slate-900">{s.title}</h2>
                    <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                      {s.status}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{s.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-5 relative h-[380px] sm:h-[440px] rounded-3xl border border-slate-200 bg-gradient-to-br from-white via-brand-50/20 to-slate-50 shadow-sm overflow-hidden">
          <Suspense fallback={<div className="absolute inset-0 flex items-center justify-center text-xs text-slate-400">Loading 3D tube…</div>}>
            <SampleTube3D sample={previewSample} className="w-full h-full" />
          </Suspense>
          <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-center justify-between text-xs">
            <span className="px-3 py-1 rounded-full bg-white/90 border border-slate-200 font-semibold text-slate-800 shadow-xs">
              Stage {current.num}: {current.title}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-brand-50 border border-brand-200 font-mono text-[11px] text-brand-700 font-semibold">
              {current.type}
            </span>
          </div>
          <div className="pointer-events-none absolute bottom-3.5 left-4 right-4 flex justify-between text-[11px] text-slate-500">
            <span className="px-2.5 py-1 rounded-full bg-white/90 border border-slate-200 shadow-xs">Click tube to uncap · Drag to orbit</span>
            <span className="px-2.5 py-1 rounded-full bg-white/90 border border-slate-200 font-mono shadow-xs">{previewSample.sampleId}</span>
          </div>
        </div>
      </div>

      <div className="mt-12 flex flex-wrap gap-3">
        <Button variant="primary" iconRight={ArrowRight} onClick={() => onNavigate('lab-3d')}>Try Interactive 3D Lab</Button>
        <Button onClick={() => onNavigate('solutions')}>Explore Role Solutions</Button>
      </div>
    </PageWrapper>
  );
}

/* ============================================================================
 * 4. SOLUTIONS PAGE
 * ============================================================================ */
const ROLE_SOLUTIONS = [
  { role: 'Admin', type: 'Blood', title: 'Principal Investigators & Lab Directors', points: ['Design custom 5-level freezer hierarchies', 'Approve or reject specimen transfer requests', 'Manage team accounts & configure LAB-ID formats'] },
  { role: 'Researcher', type: 'DNA', title: 'Research Scientists & Postdocs', points: ['Register new specimens with expiry tracking', 'Link PCR & sequencing notes to sample IDs', 'Print QR labels and initiate custody transfers'] },
  { role: 'Technician', type: 'Enzyme', title: 'Biobank & Cryo Technicians', points: ['Scan tube QR codes for instant slot lookup', 'Update remaining aliquot volumes in real time', 'Record physical freezer-to-freezer relocations'] },
  { role: 'Viewer', type: 'Serum', title: 'Compliance & Quality Auditors', points: ['Read-only inspection of registry & storage maps', 'Trace full chain-of-custody timelines in 10 seconds', 'Export CSV & JSON regulatory audit logs'] }
];

export function SolutionsPage({ onBackHome, onNavigate }) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const current = ROLE_SOLUTIONS[selectedIdx];

  return (
    <PageWrapper
      eyebrow="Role & Workflow Solutions"
      title="Tailored control for every"
      accent="member of your lab"
      description="Select a laboratory persona to see how LabLedger streamlines their daily workflow—paired with an interactive 3D specimen preview."
      onBackHome={onBackHome}
    >
      <div className="grid lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 grid sm:grid-cols-2 gap-4">
          {ROLE_SOLUTIONS.map((sol, idx) => {
            const active = idx === selectedIdx;
            return (
              <button
                key={sol.role}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`text-left p-5 rounded-2xl border transition-all duration-200 flex flex-col justify-between ${
                  active
                    ? 'bg-brand-50/60 border-brand-300 shadow-md'
                    : 'bg-white border-slate-200 hover:border-brand-200 hover:-translate-y-0.5'
                }`}
              >
                <div>
                  <RoleBadge role={sol.role} />
                  <h2 className="mt-3 font-display text-base font-bold text-slate-900">{sol.title}</h2>
                  <ul className="mt-3 space-y-2">
                    {sol.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-3.5 h-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-5 relative h-[360px] sm:h-[420px] rounded-3xl border border-slate-200 bg-gradient-to-br from-white via-brand-50/20 to-slate-50 shadow-sm overflow-hidden">
          <Suspense fallback={<div className="absolute inset-0 flex items-center justify-center text-xs text-slate-400">Loading 3D tube…</div>}>
            <SampleTube3D
              sample={{ sampleId: `ROLE-${current.role.toUpperCase()}`, type: current.type, quantity: 72, initialQuantity: 100 }}
              className="w-full h-full"
            />
          </Suspense>
          <div className="pointer-events-none absolute bottom-3.5 left-4 right-4 flex justify-between text-[11px] text-slate-600">
            <span className="px-2.5 py-1 rounded-full bg-white/90 border border-slate-200 shadow-xs font-medium">
              {current.role} View · Click tube to open
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white/90 border border-slate-200 font-mono shadow-xs">
              {current.type}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-12 flex flex-wrap gap-3">
        <Button variant="primary" onClick={() => onNavigate('contact')}>Request a Team Demo</Button>
        <Button onClick={() => onNavigate('industries')}>View Supported Industries</Button>
      </div>
    </PageWrapper>
  );
}

/* ============================================================================
 * 5. INDUSTRIES PAGE
 * ============================================================================ */
const INDUSTRIES = [
  {
    id: 'academic',
    icon: Microscope,
    title: 'Academic & University Research',
    summary: 'Organize shared -80°C freezers across rotating PhD cohorts, postdocs, and multi-lab grants.',
    tubes: [[0, 0, 'DNA'], [0, 1, 'DNA'], [0, 3, 'RNA'], [1, 1, 'Cell Culture'], [1, 4, 'Enzyme'], [2, 2, 'Proteins'], [3, 0, 'Blood'], [3, 5, 'Plasma']]
  },
  {
    id: 'biotech',
    icon: Dna,
    title: 'Biotech & Pre-Clinical R&D',
    summary: 'Connect assay protocols, reagent expiry limits, and batch concentrations with zero spreadsheet drift.',
    tubes: [[0, 0, 'Proteins'], [0, 2, 'Enzyme'], [0, 4, 'Cell Culture'], [1, 1, 'DNA'], [1, 3, 'RNA'], [2, 0, 'Serum'], [2, 4, 'Plasma'], [3, 2, 'Blood']]
  },
  {
    id: 'biobank',
    icon: Building2,
    title: 'Clinical Biobanks & Repositories',
    summary: 'Enforce strict transfer approvals, donor cohort tracking, and exportable GLP audit trails.',
    tubes: [[0, 0, 'Blood'], [0, 1, 'Blood'], [0, 2, 'Serum'], [0, 3, 'Plasma'], [1, 0, 'Blood'], [1, 2, 'Tissue'], [2, 1, 'Saliva'], [2, 4, 'DNA']]
  }
];

export function IndustriesPage({ onBackHome, onNavigate }) {
  const [activeId, setActiveId] = useState('academic');
  const current = INDUSTRIES.find((i) => i.id === activeId) || INDUSTRIES[0];
  const tubes = useMemo(
    () => current.tubes.map(([row, col, type], idx) => ({ _id: `ind-${current.id}-${idx}`, row, col, type })),
    [current]
  );

  return (
    <PageWrapper
      eyebrow="Industries We Serve"
      title="Precision sample tracking across"
      accent="life sciences"
      description="Switch between laboratory sectors below to inspect how LabLedger organizes cohorts, reagents, and cryogenic storage."
      onBackHome={onBackHome}
    >
      <div className="flex flex-wrap gap-2.5 mb-8">
        {INDUSTRIES.map((ind) => {
          const Icon = ind.icon;
          const active = ind.id === activeId;
          return (
            <button
              key={ind.id}
              type="button"
              onClick={() => setActiveId(ind.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border transition-all ${
                active
                  ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-brand-300'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{ind.title}</span>
            </button>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 bg-brand-50 px-2.5 py-1 rounded-full border border-brand-200">
              {current.title}
            </span>
            <h2 className="font-display text-2xl font-bold text-slate-900">{current.title}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{current.summary}</p>
            <div className="pt-2 flex flex-wrap gap-2">
              {Array.from(new Set(current.tubes.map((t) => t[2]))).map((type) => (
                <span key={type} className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700">
                  {type}
                </span>
              ))}
            </div>
          </div>
          <div className="flex gap-3">
            <Button variant="primary" onClick={() => onNavigate('contact')}>Request Industry Demo</Button>
            <Button onClick={() => onNavigate('lab-3d')}>Open 3D Lab</Button>
          </div>
        </div>

        <div className="lg:col-span-7 relative h-[320px] sm:h-[380px] rounded-3xl border border-slate-200 bg-gradient-to-br from-white via-brand-50/20 to-slate-50 shadow-sm overflow-hidden">
          <InteractiveRack3D tubes={tubes} rows={4} cols={6} ariaLabel={`3D cryo box for ${current.title}`} />
          <div className="pointer-events-none absolute bottom-3 left-4 px-2.5 py-1 rounded-full bg-white/90 border border-slate-200 text-[11px] font-medium text-slate-600 shadow-xs">
            Drag to orbit · Click any tube to open
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}

/* ============================================================================
 * 6. INTERACTIVE 3D LAB PAGE (Virtual Laboratory Simulation)
 * ============================================================================ */
export function Interactive3DLabPage({ onBackHome, onNavigate }) {
  return (
    <PageWrapper
      eyebrow="Virtual Laboratory Simulation"
      title="Hands-on interactive"
      accent="3D laboratory"
      description="Directly manipulate 3D lab equipment with your mouse: pour reagents between vials, steer an articulated robotic arm, assemble tube components, open the -80°C cryo freezer, dive inside a sample, sort specimens, or explore freely."
      onBackHome={onBackHome}
    >
      <div className="relative h-[540px] sm:h-[600px] lg:h-[640px] rounded-3xl border border-slate-200 bg-white shadow-md overflow-hidden mb-8">
        <Suspense fallback={<div className="absolute inset-0 flex items-center justify-center text-xs text-slate-400">Initializing Virtual Laboratory…</div>}>
          <VirtualLabScene className="w-full h-full" />
        </Suspense>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <Button variant="primary" onClick={() => onNavigate('contact')}>Request a Live Lab Demo</Button>
        <Button onClick={() => onNavigate('features')}>Explore Platform Features</Button>
      </div>
    </PageWrapper>
  );
}

/* ============================================================================
 * 7. SECURITY PAGE
 * ============================================================================ */
const SECURITY_CONTROLS = [
  { icon: Users, title: '4-Role RBAC Isolation', desc: 'Strict server-enforced boundaries between Admin (PI), Researcher, Technician, and Read-Only Auditor.' },
  { icon: History, title: 'Immutable Append-Only Audit', desc: 'Every sample creation, quantity edit, and transfer is permanently logged—no user can delete audit history.' },
  { icon: KeyRound, title: 'JWT & Bcrypt Authentication', desc: 'Signed JSON Web Tokens with hashed credentials and automatic expiry handling.' },
  { icon: Database, title: 'MongoDB Atlas Encryption', desc: 'TLS-encrypted transport and cloud-persisted collections with automatic fallback safety.' }
];

export function SecurityPage({ onBackHome, onNavigate }) {
  const [locked, setLocked] = useState(true);

  return (
    <PageWrapper
      eyebrow="Security & GLP Compliance"
      title="Audit-ready governance for"
      accent="regulated biobanks"
      description="LabLedger enforces role permissions on the server, logs every change chronologically, and keeps transfer approvals traceable."
      onBackHome={onBackHome}
    >
      <div className="grid lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 grid sm:grid-cols-2 gap-4">
          {SECURITY_CONTROLS.map((c) => {
            const Icon = c.icon;
            return (
              <article key={c.title} className="rounded-2xl border border-slate-200 bg-white p-5">
                <span className="w-9 h-9 rounded-xl bg-brand-50 border border-brand-100 text-brand-600 flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </span>
                <h2 className="mt-3 font-display text-base font-bold text-slate-900">{c.title}</h2>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-500 leading-relaxed">{c.desc}</p>
              </article>
            );
          })}
        </div>

        <div className="lg:col-span-5 relative h-[360px] sm:h-[400px] rounded-3xl border border-slate-200 bg-gradient-to-br from-white via-brand-50/20 to-slate-50 shadow-sm overflow-hidden">
          <Suspense fallback={null}>
            <SampleTube3D
              sample={{ sampleId: locked ? 'LOCKED-SEAL' : 'AUDITED-OK', type: locked ? 'Blood' : 'DNA', quantity: 85, initialQuantity: 100 }}
              className="w-full h-full"
            />
          </Suspense>
          <div className="absolute bottom-3.5 left-4 right-4 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setLocked((l) => !l)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 border border-slate-200 shadow-sm text-xs font-semibold text-slate-700 hover:border-brand-300"
            >
              {locked ? <Lock className="w-3.5 h-3.5 text-brand-600" /> : <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />}
              <span>{locked ? 'Custody Sealed (Click to Inspect)' : 'Audit Verified'}</span>
            </button>
            <Button size="sm" variant="primary" onClick={() => onNavigate('contact')}>Security Brief</Button>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}

/* ============================================================================
 * 9. RESOURCES / FAQ PAGE
 * ============================================================================ */
const RESOURCES_FAQS = [
  { cat: 'Setup', q: 'How do we configure our custom Sample ID format?', a: 'Admins can set custom prefixes (e.g. LAB- or BIO-) and year/sequence formats directly inside Lab Settings.' },
  { cat: 'QR Labels', q: 'What printers work with LabLedger QR label sheets?', a: 'Any standard laser printer or thermal cryo-label printer works via the Print QR Labels sheet generator.' },
  { cat: 'Storage', q: 'How deep does the cryogenic storage hierarchy go?', a: 'Up to 5 levels: Room → Freezer → Shelf → Rack → Box → Grid Slot (e.g. 9×9 or 8×12).' },
  { cat: 'Compliance', q: 'Can we export the audit trail for external inspectors?', a: 'Yes. Both Admins and read-only Viewers/Auditors can export the full audit log as CSV or JSON in one click.' },
  { cat: 'Alerts', q: 'How do automated expiry alerts work?', a: 'A daily node-cron job checks samples expiring within 7 days and dispatches email notifications via nodemailer.' }
];

export function ResourcesPage({ onBackHome, onNavigate }) {
  const [query, setQuery] = useState('');
  const [openIdx, setOpenIdx] = useState(0);

  const filtered = useMemo(
    () => RESOURCES_FAQS.filter((f) =>
      !query.trim() ||
      f.q.toLowerCase().includes(query.toLowerCase()) ||
      f.a.toLowerCase().includes(query.toLowerCase()) ||
      f.cat.toLowerCase().includes(query.toLowerCase())
    ),
    [query]
  );

  return (
    <PageWrapper
      eyebrow="Resources & FAQ"
      title="Guides, specs and"
      accent="common questions"
      description="Everything your lab team needs to onboard onto LabLedger—plus a live 3D QR-labeled tube preview."
      onBackHome={onBackHome}
    >
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search FAQs (QR, storage, audit, expiry)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10"
            />
          </div>

          <div className="space-y-3">
            {filtered.map((item, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div key={item.q} className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="px-2 py-0.5 rounded-md bg-brand-50 text-brand-700 font-mono text-[10px] font-semibold flex-shrink-0">
                        {item.cat}
                      </span>
                      <span className="font-display text-sm font-bold text-slate-900">{item.q}</span>
                    </div>
                    <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform flex-shrink-0 ${isOpen ? 'rotate-180 text-brand-600' : ''}`} />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="relative h-[320px] rounded-3xl border border-slate-200 bg-gradient-to-br from-white via-brand-50/20 to-slate-50 shadow-sm overflow-hidden">
            <Suspense fallback={null}>
              <SampleTube3D sample={{ sampleId: 'LAB-2026-0042', type: 'Plasma', quantity: 75, initialQuantity: 100 }} className="w-full h-full" />
            </Suspense>
            <div className="pointer-events-none absolute bottom-3 left-4 right-4 flex justify-between text-[11px] text-slate-500">
              <span className="px-2.5 py-1 rounded-full bg-white/90 border border-slate-200 shadow-xs">Click tube to uncap</span>
              <span className="px-2.5 py-1 rounded-full bg-white/90 border border-slate-200 font-mono shadow-xs">LAB-2026-0042</span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-brand-600">
              <BookOpen className="w-4 h-4" />
              <h3 className="font-display text-sm font-bold text-slate-900">Need a custom walkthrough?</h3>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Our team can help map your freezers and demonstrate QR printing live.
            </p>
            <Button variant="primary" size="sm" onClick={() => onNavigate('contact')}>Request a Demo</Button>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}
