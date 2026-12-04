import React, { useState, useEffect, useRef, useCallback, Suspense, lazy } from 'react';
import {
  QrCode,
  Cuboid,
  ArrowRightLeft,
  FileText,
  History,
  TestTubes,
  CalendarClock,
  LogIn,
  ArrowRight,
  Menu,
  X,
  Check,
  Search,
  ChevronRight,
  ChevronDown
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button, IconButton, Badge, RoleBadge, Logo, ThemeToggle } from './ui';
import { sampleTypeSwatch, TONE_DOT } from '../lib/statusStyles';
import AboutUsView from './AboutUsView';
import ContactUsView from './ContactUsView';
import {
  FeaturesPage,
  HowItWorksPage,
  SolutionsPage,
  IndustriesPage,
  Interactive3DLabPage,
  SecurityPage,
  ResourcesPage
} from './marketing/MarketingPages';

const SITE_PAGES = [
  { id: 'home', label: 'Home' },
  { id: 'features', label: 'Features' },
  { id: 'how-it-works', label: 'How It Works' },
  { id: 'solutions', label: 'Solutions' },
  { id: 'industries', label: 'Industries' },
  { id: 'lab-3d', label: 'Interactive 3D Lab' },
  { id: 'security', label: 'Security' },
  { id: 'about', label: 'About Us' },
  { id: 'resources', label: 'Resources / FAQ' },
  { id: 'contact', label: 'Contact / Request a Demo' }
];

// three.js is only downloaded when the hero is actually shown (md screens and up)
const HeroScene = lazy(() => import('./three/HeroScene'));
const MD_QUERY = '(min-width: 768px)';

// "How it works" scroll story: lg screens only, loaded when the section is near
const ScrollStory3D = lazy(() => import('./three/ScrollStory3D'));
const LG_QUERY = '(min-width: 1024px)';

let webglSupport = null;
function canUseWebGL() {
  if (webglSupport === null) {
    try {
      const c = document.createElement('canvas');
      webglSupport = Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch {
      webglSupport = false;
    }
  }
  return webglSupport;
}

// The three things LabLedger is best at, shown large under the hero
const HIGHLIGHTS = [
  {
    icon: Cuboid,
    title: 'Storage map in 3D',
    description: 'Walk from room to freezer, shelf, rack and box, and see every slot and what sits in it.'
  },
  {
    icon: ArrowRightLeft,
    title: 'Chain of custody with approvals',
    description: 'Each move is logged with the custodian, reason and date, and admins approve transfers before they happen.'
  },
  {
    icon: QrCode,
    title: 'QR labels',
    description: 'Every sample gets a unique ID such as LAB-2026-0001 and a printable label you can scan to open it.'
  }
];

// Everything else, as a compact list
const MORE_FEATURES = [
  {
    icon: TestTubes,
    title: 'Sample registry',
    description: 'Filter by type, status and location, and open any sample in one click.'
  },
  {
    icon: FileText,
    title: 'Linked experiment notes',
    description: 'PCR assays, extractions and sequencing runs point to the exact samples used.'
  },
  {
    icon: History,
    title: 'Audit history',
    description: 'An append-only record of every edit, with who made it and when.'
  },
  {
    icon: CalendarClock,
    title: 'Expiry alerts',
    description: 'Samples close to their expiry date are flagged before they go to waste.'
  }
];

// Used by the mobile menu
const FEATURES = [...HIGHLIGHTS, ...MORE_FEATURES];

const STEPS = [
  { title: 'Register', desc: 'Give the sample an ID and print its label.' },
  { title: 'Store', desc: 'Place it in a box slot, down to the exact position.' },
  { title: 'Transfer', desc: 'Log every move between freezers or people.' },
  { title: 'Experiment', desc: 'Link assay results and protocols to the sample.' },
  { title: 'Audit', desc: 'See who changed what, and when.' }
];

const ROLES = [
  { role: 'Admin', title: 'Principal investigator', desc: 'Runs the team and storage, and approves transfers.' },
  { role: 'Researcher', title: 'Research scientist', desc: 'Registers samples, starts transfers and writes notes.' },
  { role: 'Technician', title: 'Lab technician', desc: 'Scans samples, updates quantities and records moves.' },
  { role: 'Viewer', title: 'Reviewer or auditor', desc: 'Read-only access to samples, storage and the audit log.' }
];

/* ------------------------------------------------------------------
 * Landing page building blocks (below the hero)
 * Small, static previews built from the app's own UI pieces, so the
 * page shows the product instead of describing it.
 * ------------------------------------------------------------------ */

/** Fades content up as it scrolls into view (instant with reduced motion). */
function Reveal({ children, className = '', delay = 0, as: Tag = 'div' }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (!('IntersectionObserver' in window)) { setShown(true); return undefined; }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setShown(true); io.disconnect(); }
    }, { rootMargin: '0px 0px -8% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag
      ref={ref}
      style={shown && delay ? { transitionDelay: `${delay}ms` } : undefined}
      className={`transition-all duration-700 ease-out motion-reduce:transition-none motion-reduce:opacity-100 motion-reduce:translate-y-0 ${
        shown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
      } ${className}`}
    >
      {children}
    </Tag>
  );
}

/** Section heading: small brand eyebrow, title, one-line description. */
function SectionHeading({ id, eyebrow, title, description, center = false }) {
  return (
    <div className={center ? 'text-center max-w-2xl mx-auto' : 'max-w-2xl'}>
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-brand-600">{eyebrow}</p>
      <h2 id={id} className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 scroll-mt-24">{title}</h2>
      {description && <p className="mt-3 text-base sm:text-lg text-slate-500 leading-relaxed">{description}</p>}
    </div>
  );
}

/* ---- previews ---- */

// Mini box: 6 × 9 slots, a few filled with sample-type colours, one selected
const MINI_BOX = {
  rows: 6,
  cols: 9,
  filled: {
    '0:0': 'Blood', '0:1': 'Blood', '0:2': 'Plasma', '0:5': 'DNA', '0:6': 'DNA',
    '1:0': 'Serum', '1:3': 'RNA', '1:4': 'RNA', '1:8': 'Cell Culture',
    '2:1': 'Tissue', '2:2': 'Tissue', '2:6': 'Saliva',
    '3:0': 'Blood', '3:4': 'Enzyme', '3:7': 'Proteins',
    '4:2': 'DNA', '4:3': 'DNA', '4:8': 'Serum',
    '5:5': 'Cell Culture', '5:6': 'Plasma',
  },
  selected: '2:4',
};

function PreviewStorage() {
  const letters = 'ABCDEF';
  return (
    <div className="h-full flex items-center gap-6">
      {/* Box grid: capped width so the slots stay small */}
      <div className="w-full max-w-[300px] flex flex-col gap-3">
        <div className="flex items-center gap-1 text-[11px] text-slate-500 flex-wrap">
          <span>Room 104</span><ChevronRight className="w-3 h-3" aria-hidden="true" />
          <span>Freezer 1</span><ChevronRight className="w-3 h-3" aria-hidden="true" />
          <span className="font-medium text-slate-900">Box Red #1</span>
        </div>
        <div className="grid gap-1" style={{ gridTemplateColumns: `12px repeat(${MINI_BOX.cols}, minmax(0, 1fr))` }} aria-hidden="true">
          {Array.from({ length: MINI_BOX.rows }).map((_, r) => (
            <React.Fragment key={r}>
              <span className="text-[9px] font-mono text-slate-400 self-center">{letters[r]}</span>
              {Array.from({ length: MINI_BOX.cols }).map((__, c) => {
                const key = `${r}:${c}`;
                const type = MINI_BOX.filled[key];
                const isSel = key === MINI_BOX.selected;
                return (
                  <span
                    key={key}
                    className={`aspect-square rounded-[4px] ${
                      type ? sampleTypeSwatch(type) : isSel ? 'bg-brand-50 ring-2 ring-brand-500' : 'bg-white border border-slate-200'
                    }`}
                  />
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Slot details, like the inspector on the real Storage map (wider cards only) */}
      <div className="hidden sm:flex flex-1 min-w-0 flex-col gap-2.5">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs text-slate-500">Slot C5</span>
            <Badge tone="success" size="sm">Free</Badge>
          </div>
          <p className="mt-2 text-[13px] text-slate-700">Ready for a new sample</p>
          <span className="mt-3 inline-flex items-center h-7 px-2.5 rounded-md bg-brand-600 text-white text-xs font-medium">Store sample here</span>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs text-slate-500 truncate">A1 · LAB-2026-0001</span>
            <Badge tone="brand" size="sm">Blood</Badge>
          </div>
          <p className="mt-2 text-[13px] text-slate-700 truncate">Whole blood EDTA, cohort A</p>
          <p className="text-xs text-slate-500">10.5 ml · -80°C</p>
        </div>
        <p className="text-xs text-slate-500">34 of 54 slots free</p>
      </div>
    </div>
  );
}

function PreviewCustody() {
  const items = [
    { tone: 'success', title: 'Registered', meta: 'Anita Rao · Freezer 1, A2' },
    { tone: 'warning', title: 'Moved to Freezer 2', meta: 'Ravi Patel · approved by Dr. Chen' },
    { tone: 'purple', title: 'Used in RT-PCR', meta: 'Experiment linked · 40 µl' },
  ];
  return (
    <ol className="h-full flex flex-col justify-center">
      {items.map((it, i) => (
        <li key={it.title} className="relative flex gap-3 pb-4 last:pb-0">
          {i < items.length - 1 && <span className="absolute left-[7px] top-4 bottom-0 w-px bg-slate-200" aria-hidden="true" />}
          <span className={`mt-1 w-3.5 h-3.5 rounded-full ring-4 ring-slate-50 flex-shrink-0 ${TONE_DOT[it.tone]}`} aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-slate-900">{it.title}</p>
            <p className="text-xs text-slate-500 truncate">{it.meta}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

// A QR-like pattern (decorative): three finder squares plus a fixed scatter of modules
function MiniQr({ size = 21 }) {
  const cells = [];
  const finder = (x, y) => x < 7 && y < 7;
  const inFinder = (x, y) => finder(x, y) || finder(size - 1 - x, y) || finder(x, size - 1 - y);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let on;
      if (inFinder(x, y)) {
        const fx = x < 7 ? x : size - 1 - x;
        const fy = y < 7 ? y : size - 1 - y;
        const d = Math.max(Math.abs(fx - 3), Math.abs(fy - 3));
        on = d === 3 || d <= 1;
      } else {
        on = ((x * 7 + y * 13 + x * y) % 5) < 2;
      }
      if (on) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />);
    }
  }
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full text-slate-900" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
      {cells}
    </svg>
  );
}

function PreviewQr() {
  return (
    <div className="h-full flex items-center justify-center">
      <div className="w-full max-w-[220px] rounded-xl border border-slate-200 bg-white p-3 shadow-sm flex items-center gap-3">
        <div className="w-16 h-16 flex-shrink-0 p-1 rounded-md border border-slate-100"><MiniQr /></div>
        <div className="min-w-0">
          <p className="font-mono text-xs font-semibold text-slate-900">LAB-2026-0042</p>
          <p className="text-[11px] text-slate-500 truncate">Blood plasma · -80°C</p>
          <p className="text-[11px] text-slate-500">Box C · B3</p>
        </div>
      </div>
    </div>
  );
}

function PreviewAlerts() {
  const rows = [
    { id: 'LAB-0001', name: 'Whole blood EDTA', tone: 'danger', label: 'Expired' },
    { id: 'LAB-0005', name: 'Taq polymerase', tone: 'warning', label: '3d left' },
    { id: 'LAB-1007', name: 'Saliva aliquot', tone: 'warning', label: '6d left' },
  ];
  return (
    <ul className="h-full flex flex-col justify-center divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
      {rows.map((r) => (
        <li key={r.id} className="flex items-center gap-2 px-3 py-2">
          <span className="font-mono text-[11px] text-slate-500 w-[62px] flex-shrink-0">{r.id}</span>
          <span className="text-xs text-slate-800 truncate flex-1">{r.name}</span>
          <Badge tone={r.tone} size="sm">{r.label}</Badge>
        </li>
      ))}
    </ul>
  );
}

function PreviewExperiment() {
  return (
    <div className="h-full flex flex-col justify-center gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-slate-900 truncate">RT-PCR viral load</p>
        <Badge tone="success" size="sm">Completed</Badge>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {['LAB-2026-1007', 'LAB-2026-0003'].map((id) => (
          <span key={id} className="font-mono text-[11px] px-1.5 py-0.5 rounded border border-slate-200 bg-white text-slate-600">{id}</span>
        ))}
      </div>
      <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-2 py-1.5">N1 Ct = 22.4 · high viral load</p>
    </div>
  );
}

function PreviewAudit() {
  const rows = [
    { time: '09:41', action: 'Approve transfer', tone: 'success', who: 'Dr. Sarah Chen' },
    { time: '09:12', action: 'Update sample', tone: 'info', who: 'Ravi Patel' },
    { time: '08:55', action: 'Create sample', tone: 'success', who: 'Dr. Anita Rao' },
    { time: '08:30', action: 'Request transfer', tone: 'warning', who: 'Ravi Patel' },
  ];
  return (
    <ul className="h-full flex flex-col justify-center divide-y divide-slate-100">
      {rows.map((r) => (
        <li key={r.time} className="flex items-center gap-3 py-2">
          <span className="font-mono text-[11px] text-slate-400 w-10 flex-shrink-0 tabular-nums">{r.time}</span>
          <Badge tone={r.tone} size="sm">{r.action}</Badge>
          <span className="text-xs text-slate-600 truncate">{r.who}</span>
          <span className="ml-auto text-[11px] text-slate-400 hidden sm:inline">append-only</span>
        </li>
      ))}
    </ul>
  );
}

function PreviewSearch() {
  return (
    <div className="h-full flex flex-col justify-center gap-2">
      <div className="flex items-center gap-2 h-9 px-3 rounded-lg border border-slate-200 bg-white text-[13px] text-slate-900">
        <Search className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
        <span>0042</span>
        <kbd className="ml-auto text-[10px] font-mono text-slate-400 border border-slate-200 rounded px-1">⌘K</kbd>
      </div>
      <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 flex items-center gap-2">
        <span className="font-mono text-[11px] text-slate-500">LAB-2026-0042</span>
        <span className="text-xs text-slate-800 truncate">Blood plasma aliquot</span>
      </div>
    </div>
  );
}

// The feature bento: one large tile per row plus smaller ones
const BENTO = [
  { key: 'storage', span: 'lg:col-span-2', icon: Cuboid, title: 'A storage map you can walk through', description: 'Room, freezer, shelf, rack and box in 3D. Every slot shows what sits in it, and one click opens the sample.', Preview: PreviewStorage, tall: true },
  { key: 'qr', span: '', icon: QrCode, title: 'One scan to the sample', description: 'Each label links straight to its sample page.', Preview: PreviewQr },
  { key: 'custody', span: '', icon: ArrowRightLeft, title: 'Chain of custody', description: 'Every move logged, with admin approval.', Preview: PreviewCustody },
  { key: 'alerts', span: '', icon: CalendarClock, title: 'Expiry alerts', description: 'Samples near expiry surface before they go to waste.', Preview: PreviewAlerts },
  { key: 'experiments', span: '', icon: FileText, title: 'Linked experiments', description: 'Results point to the exact samples used.', Preview: PreviewExperiment },
  { key: 'audit', span: 'lg:col-span-2', icon: History, title: 'An audit log nobody can rewrite', description: 'Who changed what and when, append-only and exportable for review.', Preview: PreviewAudit },
  { key: 'search', span: '', icon: Search, title: 'Find anything fast', description: 'Samples, freezers, people and pages from one search box.', Preview: PreviewSearch },
];

function BentoCard({ item, delay }) {
  const { icon: Icon, title, description, Preview, span, tall } = item;
  return (
    <Reveal as="li" delay={delay} className={`${span} group`}>
      <article className="relative h-full flex flex-col rounded-2xl border border-slate-200 bg-white overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:border-brand-200/80 motion-reduce:hover:translate-y-0">
        <div
          className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-brand-600 via-rose-500 to-amber-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none z-10"
          aria-hidden="true"
        />
        <div className={`relative flex-1 bg-gradient-to-b from-slate-50/90 to-slate-50/40 border-b border-slate-100 px-5 py-5 sm:px-6 ${tall ? 'min-h-[220px]' : 'min-h-[168px]'}`}>
          <Preview />
        </div>
        <div className="p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-brand-50 border border-brand-100 flex items-center justify-center text-brand-600 group-hover:bg-brand-600 group-hover:text-white group-hover:border-brand-600 transition-colors duration-200 flex-shrink-0">
              <Icon className="w-4 h-4" aria-hidden="true" />
            </span>
            <h3 className="text-base font-semibold tracking-tight text-slate-900 group-hover:text-brand-700 transition-colors">{title}</h3>
          </div>
          <p className="mt-2 text-sm text-slate-500 leading-relaxed">{description}</p>
        </div>
      </article>
    </Reveal>
  );
}

// What each role can do, matching the permissions in AuthContext
const ROLE_CARDS = [
  { role: 'Admin', title: 'Principal investigator', can: ['Builds the storage layout', 'Approves and rejects transfers', 'Manages the team and settings'] },
  { role: 'Researcher', title: 'Research scientist', can: ['Registers and edits samples', 'Requests transfers', 'Writes experiment notes'] },
  { role: 'Technician', title: 'Lab technician', can: ['Scans and stores samples', 'Updates quantities and status', 'Records moves'] },
  { role: 'Viewer', title: 'Reviewer or auditor', can: ['Reads samples and storage', 'Reviews the audit log', 'Exports reports'] },
];

const FACTS = [
  { value: '5', label: 'storage levels, from room down to the exact slot' },
  { value: '1 scan', label: 'from a tube label to its full history' },
  { value: '4', label: 'roles, each with clear permissions' },
  { value: '0', label: 'spreadsheets or paper binders needed' },
];


export default function OnboardingScreen({ onOpenLogin }) {
  const { setShowOnboarding, user } = useAuth();
  const [activePage, setActivePage] = useState('home');
  const [platformOpen, setPlatformOpen] = useState(false);
  const platformMenuRef = useRef(null);

  useEffect(() => {
    if (!platformOpen) return undefined;
    const onOutside = (e) => {
      if (platformMenuRef.current && !platformMenuRef.current.contains(e.target)) {
        setPlatformOpen(false);
      }
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') setPlatformOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [platformOpen]);

  const navigatePage = (pageId) => {
    setActivePage(pageId);
    setPlatformOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goToAbout = () => navigatePage('about');
  const goToContact = () => navigatePage('contact');

  const goToHomeSection = (sectionId) => {
    setPlatformOpen(false);
    if (activePage !== 'home') {
      setActivePage('home');
      setTimeout(() => {
        if (sectionId) {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 60);
    } else if (sectionId) {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const showHero3D = canUseWebGL();
  // Scroll story (lg + WebGL): sticky 3D tube beside the steps
  const [isLg, setIsLg] = useState(() => window.matchMedia?.(LG_QUERY).matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.(LG_QUERY);
    if (!mq) return undefined;
    const on = (e) => setIsLg(e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const storyMode = isLg && canUseWebGL();
  const howRef = useRef(null);
  const storyStepsRef = useRef(null);
  const [storyNear, setStoryNear] = useState(false);
  const [activeStep, setActiveStep] = useState(0);

  // Progress (0..1) of the reading line (middle of the viewport) through the steps
  const getStoryProgress = useCallback(() => {
    const el = storyStepsRef.current;
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    const line = window.innerHeight * 0.5;
    return Math.min(1, Math.max(0, (line - r.top) / Math.max(r.height, 1)));
  }, []);

  // Load the 3D scene only once the section comes near the viewport
  useEffect(() => {
    if (!storyMode || storyNear) return undefined;
    const el = howRef.current;
    if (!el || !('IntersectionObserver' in window)) { setStoryNear(true); return undefined; }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setStoryNear(true); io.disconnect(); }
    }, { rootMargin: '600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [storyMode, storyNear]);

  // Highlight the step the tube is at (same mapping as the 3D scene)
  useEffect(() => {
    if (!storyMode) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      setActiveStep(Math.min(STEPS.length - 1, Math.floor(getStoryProgress() * STEPS.length)));
    };
    const onScroll = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [storyMode, getStoryProgress]);

  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const hamburgerRef = useRef(null);
  const drawerRef = useRef(null);

  // Throttled scroll listener
  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setIsScrolled(window.scrollY > 24);
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    setIsScrolled(window.scrollY > 24);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Lock body scroll when mobile menu is open & trap focus
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
      const handleKeyDown = (e) => {
        if (e.key === 'Escape') {
          setMobileMenuOpen(false);
          hamburgerRef.current?.focus();
        } else if (e.key === 'Tab' && drawerRef.current) {
          const focusableElements = drawerRef.current.querySelectorAll(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
          );
          if (focusableElements.length > 0) {
            const first = focusableElements[0];
            const last = focusableElements[focusableElements.length - 1];
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first.focus();
            }
          }
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = '';
        window.removeEventListener('keydown', handleKeyDown);
      };
    } else {
      document.body.style.overflow = '';
    }
  }, [mobileMenuOpen]);

  const handleCloseDrawer = () => {
    setMobileMenuOpen(false);
    hamburgerRef.current?.focus();
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      {/* Scroll-aware sticky public header */}
      <header
        data-scrolled={isScrolled ? 'true' : 'false'}
        className="public-header sticky top-0 z-30 w-full"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => goToHomeSection(null)}
            className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded-lg"
            aria-label="LabLedger Home"
          >
            <Logo subtitle="Research sample tracking" className="hidden sm:inline-flex" />
            <Logo subtitle={null} className="sm:hidden" />
          </button>

          {/* Desktop actions */}
          <div className="hidden lg:flex items-center gap-5">
            <nav aria-label="Primary" className="flex items-center gap-4 text-[13px] font-medium text-slate-600">
              <button
                type="button"
                onClick={() => navigatePage('home')}
                aria-current={activePage === 'home' ? 'page' : undefined}
                className={`transition-colors rounded-md px-1.5 py-1 ${activePage === 'home' ? 'text-brand-600 font-semibold' : 'hover:text-brand-600'}`}
              >
                Home
              </button>

              {/* Platform dropdown: Features, How It Works, Solutions, Industries */}
              <div className="relative" ref={platformMenuRef}>
                <button
                  type="button"
                  onClick={() => setPlatformOpen((o) => !o)}
                  aria-expanded={platformOpen}
                  aria-haspopup="true"
                  className={`inline-flex items-center gap-1 transition-colors rounded-md px-1.5 py-1 ${
                    ['features', 'how-it-works', 'solutions', 'industries'].includes(activePage)
                      ? 'text-brand-600 font-semibold'
                      : 'hover:text-brand-600'
                  }`}
                >
                  <span>Platform</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${platformOpen ? 'rotate-180' : ''}`} />
                </button>

                {platformOpen && (
                  <div className="popover-menu absolute left-0 mt-2 w-52 bg-white py-1.5 z-50">
                    {[
                      ['features', 'Features'],
                      ['how-it-works', 'How It Works'],
                      ['solutions', 'Solutions'],
                      ['industries', 'Industries']
                    ].map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => navigatePage(id)}
                        className={`w-full text-left px-3.5 py-2 text-xs font-medium transition-colors ${
                          activePage === id
                            ? 'bg-brand-50 text-brand-700 font-semibold'
                            : 'text-slate-700 hover:bg-slate-50 hover:text-brand-600'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {[
                ['lab-3d', '3D Lab'],
                ['security', 'Security'],
                ['about', 'About Us'],
                ['resources', 'Resources'],
                ['contact', 'Contact']
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigatePage(id)}
                  aria-current={activePage === id ? 'page' : undefined}
                  className={`transition-colors whitespace-nowrap rounded-md px-1.5 py-1 ${
                    activePage === id ? 'text-brand-600 font-semibold' : 'hover:text-brand-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>
            <div className="h-4 w-px bg-slate-200" aria-hidden="true" />
            <div className="flex items-center gap-2.5">
              <ThemeToggle />
              {user ? (
                <Button variant="primary" size="sm" iconRight={ArrowRight} onClick={() => setShowOnboarding(false)}>
                  Workspace
                </Button>
              ) : (
                <Button variant="primary" size="sm" icon={LogIn} onClick={onOpenLogin}>
                  Sign in
                </Button>
              )}
            </div>
          </div>

          {/* Mobile/Tablet actions + menu trigger (< 1024px) */}
          <div className="flex lg:hidden items-center gap-2">
            <ThemeToggle />
            {user ? (
              <Button variant="primary" size="sm" iconRight={ArrowRight} onClick={() => setShowOnboarding(false)}>
                Enter
              </Button>
            ) : (
              <Button variant="primary" size="sm" icon={LogIn} onClick={onOpenLogin}>
                Sign in
              </Button>
            )}
            <IconButton
              ref={hamburgerRef}
              icon={Menu}
              label="Open menu"
              variant="secondary"
              size="sm"
              onClick={() => setMobileMenuOpen(true)}
              aria-expanded={mobileMenuOpen}
            />
          </div>
        </div>
      </header>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            onClick={handleCloseDrawer}
            className="fixed inset-0 bg-ink-950/60 drawer-backdrop"
            aria-hidden="true"
          />

          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-white z-50 flex flex-col border-r border-slate-200 drawer-panel"
          >
            <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <Logo size="sm" subtitle={null} />
              <IconButton icon={X} label="Close menu" onClick={handleCloseDrawer} />
            </div>

            <div className="p-4 space-y-5 overflow-y-auto flex-1">
              <p className="text-[13px] text-slate-600 leading-relaxed">
                A digital logbook for research samples: what each one is, where it is stored, who moved it and what it was used for.
              </p>

              <div>
                <p className="px-1 mb-2 text-xs font-medium text-slate-500">Pages</p>
                <div className="grid grid-cols-1 gap-1.5">
                  {SITE_PAGES.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        handleCloseDrawer();
                        navigatePage(p.id);
                      }}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold border text-left transition-colors ${
                        activePage === p.id
                          ? 'bg-brand-50 text-brand-700 border-brand-200'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-brand-200'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="px-1 mb-2 text-xs font-medium text-slate-500">Features</p>
                <ul className="space-y-1">
                  {FEATURES.slice(0, 5).map(({ icon: Icon, title }) => (
                    <li key={title} className="flex items-center gap-2.5 px-2 py-2 rounded-lg text-[13px] text-slate-700">
                      <Icon className="w-4 h-4 text-slate-400 flex-shrink-0" aria-hidden="true" />
                      <span>{title}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="p-4 border-t border-slate-100">
              {user ? (
                <Button
                  variant="primary"
                  fullWidth
                  iconRight={ArrowRight}
                  onClick={() => {
                    handleCloseDrawer();
                    setShowOnboarding(false);
                  }}
                >
                  Enter workspace
                </Button>
              ) : (
                <Button
                  variant="primary"
                  fullWidth
                  icon={LogIn}
                  onClick={() => {
                    handleCloseDrawer();
                    onOpenLogin();
                  }}
                >
                  Sign in
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {activePage === 'about' ? (
        <AboutUsView
          user={user}
          onOpenLogin={onOpenLogin}
          onEnterWorkspace={() => setShowOnboarding(false)}
          onBackHome={() => navigatePage('home')}
        />
      ) : activePage === 'contact' ? (
        <ContactUsView onBackHome={() => navigatePage('home')} />
      ) : activePage === 'features' ? (
        <FeaturesPage onBackHome={() => navigatePage('home')} onNavigate={navigatePage} onOpenLogin={onOpenLogin} />
      ) : activePage === 'how-it-works' ? (
        <HowItWorksPage onBackHome={() => navigatePage('home')} onNavigate={navigatePage} />
      ) : activePage === 'solutions' ? (
        <SolutionsPage onBackHome={() => navigatePage('home')} onNavigate={navigatePage} />
      ) : activePage === 'industries' ? (
        <IndustriesPage onBackHome={() => navigatePage('home')} onNavigate={navigatePage} />
      ) : activePage === 'lab-3d' ? (
        <Interactive3DLabPage onBackHome={() => navigatePage('home')} onNavigate={navigatePage} />
      ) : activePage === 'security' ? (
        <SecurityPage onBackHome={() => navigatePage('home')} onNavigate={navigatePage} />
      ) : activePage === 'resources' ? (
        <ResourcesPage onBackHome={() => navigatePage('home')} onNavigate={navigatePage} />
      ) : (
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        {/* Hero: text left, 3D sample box right (md and up) */}
        <section className="relative py-14 sm:py-20 lg:py-24 grid md:grid-cols-2 gap-10 lg:gap-16 items-center">
          {/* Subtle ambient radial glow & clinical dot texture behind hero */}
          <div
            className="pointer-events-none absolute -top-12 right-0 w-[440px] h-[440px] rounded-full bg-[radial-gradient(circle,rgba(225,29,72,0.09)_0%,rgba(244,63,94,0.03)_45%,transparent_72%)] blur-2xl -z-10"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.28] -z-10"
            style={{
              backgroundImage: 'radial-gradient(circle, rgba(225, 29, 72, 0.18) 1px, transparent 1px)',
              backgroundSize: '26px 26px',
              maskImage: 'radial-gradient(ellipse 80% 70% at 60% 45%, black 35%, transparent 100%)',
              WebkitMaskImage: 'radial-gradient(ellipse 80% 70% at 60% 45%, black 35%, transparent 100%)',
            }}
            aria-hidden="true"
          />

          <div className="text-center md:text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 border border-brand-200/80 text-brand-700 text-xs font-medium shadow-xs">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="animate-radar absolute inline-flex h-full w-full rounded-full bg-brand-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-brand-600" />
              </span>
              <span>For research, biotech and biobank labs</span>
            </div>

            <h1 className="mt-4 font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.08]">
              Total traceability for every{' '}
              <span className="bg-gradient-to-r from-brand-600 via-rose-500 to-brand-700 bg-clip-text text-transparent">
                laboratory specimen
              </span>
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl mx-auto md:mx-0">
              Replace spreadsheets and paper binders with an interactive digital logbook.
              Track what each sample is, exactly where it is stored in cryogenic racks, who moved it, and its linked experiment results.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center md:justify-start">
              {user ? (
                <Button variant="primary" size="lg" iconRight={ArrowRight} onClick={() => setShowOnboarding(false)} className="w-full sm:w-auto shadow-md shadow-brand-600/20">
                  Go to your workspace
                </Button>
              ) : (
                <Button variant="primary" size="lg" icon={LogIn} onClick={onOpenLogin} className="w-full sm:w-auto shadow-md shadow-brand-600/20">
                  Sign in with email
                </Button>
              )}
              <Button
                size="lg"
                onClick={() => document.getElementById('how-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className="w-full sm:w-auto"
              >
                See how it works
              </Button>
            </div>
          </div>

          <div className="block relative h-[350px] sm:h-[390px] md:h-[440px] rounded-3xl border border-slate-200/80 bg-gradient-to-br from-white/70 via-brand-50/20 to-slate-50/70 shadow-sm overflow-hidden" aria-hidden={false}>
            {showHero3D && (
              <Suspense
                fallback={
                  <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-400">
                    Loading 3D lab…
                  </div>
                }
              >
                <HeroScene className="absolute inset-0" />
              </Suspense>
            )}
          </div>
        </section>

        {/* Facts strip */}
        <section aria-label="LabLedger at a glance" className="border-y border-slate-200">
          <ul className="grid grid-cols-2 lg:grid-cols-4">
            {FACTS.map((f, i) => (
              <Reveal
                as="li"
                key={f.label}
                delay={i * 80}
                className={`group relative py-8 lg:py-10 px-3 sm:px-6 transition-colors hover:bg-slate-50/70 ${i % 2 === 1 ? 'border-l border-slate-200' : ''} ${i >= 2 ? 'border-t lg:border-t-0 border-slate-200' : ''} ${i === 2 ? 'lg:border-l' : ''}`}
              >
                <span className="absolute top-0 left-0 right-0 h-[2px] bg-brand-600 scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left motion-reduce:transition-none" aria-hidden="true" />
                <p className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 group-hover:text-brand-600 transition-colors tabular-nums">{f.value}</p>
                <p className="mt-2 text-sm text-slate-500 leading-snug max-w-[220px]">{f.label}</p>
              </Reveal>
            ))}
          </ul>
        </section>

        {/* Features: bento grid with small product previews */}
        <section aria-labelledby="features-heading" className="pt-20 lg:pt-28">
          <Reveal>
            <SectionHeading
              id="features-heading"
              eyebrow="Features"
              title="Everything a sample needs, in one place"
              description="From the moment a tube is labelled to the day it is used up, LabLedger keeps its location, its moves and its results together."
            />
          </Reveal>
          <ul className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {BENTO.map((item, i) => (
              <BentoCard key={item.key} item={item} delay={(i % 3) * 90} />
            ))}
          </ul>
        </section>

        {/* How it works: vertical timeline below lg, horizontal on lg; on lg with
            WebGL, a scroll story with a sticky 3D tube beside the steps */}
        <section ref={howRef} aria-labelledby="how-heading" className="pt-20 lg:pt-28 scroll-mt-20">
          <Reveal>
            <SectionHeading
              id="how-heading"
              eyebrow="Workflow"
              title="How it works"
              description="Follow one sample through its life in the lab. Open any sample to see this same history."
            />
          </Reveal>
          {storyMode ? (
            <div className="mt-12 grid grid-cols-5 gap-16">
              <ol ref={storyStepsRef} className="col-span-2">
                {STEPS.map((step, i) => {
                  const isActive = i === activeStep;
                  return (
                    <li
                      key={step.title}
                      aria-current={isActive ? 'step' : undefined}
                      className={`min-h-[50vh] flex items-center transition-opacity duration-200 ease-out motion-reduce:transition-none ${isActive ? 'opacity-100' : 'opacity-40'}`}
                    >
                      <div className="flex gap-4">
                        <span className={`w-9 h-9 rounded-full border text-sm font-semibold flex items-center justify-center flex-shrink-0 tabular-nums transition-colors duration-200 motion-reduce:transition-none ${isActive ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-slate-700'}`}>
                          {i + 1}
                        </span>
                        <div className="min-w-0 pt-1">
                          <h3 className="text-xl font-semibold tracking-tight text-slate-900">{step.title}</h3>
                          <p className="mt-1.5 text-base text-slate-500 leading-relaxed max-w-sm">{step.desc}</p>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
              <div className="col-span-3 sticky top-24 self-start h-[420px] rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 via-white to-brand-50/20 shadow-sm overflow-hidden">
                <div className="pointer-events-none absolute top-4 left-4 z-10 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/90 backdrop-blur-sm border border-slate-200/90 shadow-xs text-xs font-medium text-slate-700">
                  <span className="w-2 h-2 rounded-full bg-brand-600" />
                  <span>Step {activeStep + 1} of {STEPS.length} · {STEPS[activeStep]?.title}</span>
                </div>
                {storyNear && (
                  <Suspense fallback={null}>
                    <ScrollStory3D className="absolute inset-0" getProgress={getStoryProgress} />
                  </Suspense>
                )}
              </div>
            </div>
          ) : (
            <ol className="mt-10 lg:mt-12 grid grid-cols-1 gap-8 lg:grid-cols-5 lg:gap-6">
              {STEPS.map((step, i) => {
                const isLast = i === STEPS.length - 1;
                return (
                  <Reveal as="li" key={step.title} delay={i * 70} className="relative flex gap-4 lg:flex-col lg:gap-0">
                    {/* Vertical connector (below lg) */}
                    {!isLast && (
                      <span className="absolute left-[17px] top-11 -bottom-6 w-px bg-slate-200 lg:hidden" aria-hidden="true" />
                    )}
                    <div className="flex items-center lg:mb-5">
                      <span className="w-9 h-9 rounded-full border border-slate-300 bg-white text-sm font-semibold text-slate-700 flex items-center justify-center flex-shrink-0 tabular-nums">
                        {i + 1}
                      </span>
                      {/* Horizontal connector (lg) */}
                      {!isLast && <span className="hidden lg:block flex-1 h-px bg-slate-200 ml-3 -mr-3" aria-hidden="true" />}
                    </div>
                    <div className="min-w-0 pt-1.5 lg:pt-0 lg:pr-4">
                      <h3 className="text-base font-semibold text-slate-900">{step.title}</h3>
                      <p className="mt-1 text-sm text-slate-500 leading-relaxed">{step.desc}</p>
                    </div>
                  </Reveal>
                );
              })}
            </ol>
          )}
        </section>

        {/* Roles: what each person can do */}
        <section aria-labelledby="roles-heading" className="pt-20 lg:pt-28">
          <Reveal>
            <SectionHeading
              id="roles-heading"
              eyebrow="Access"
              title="The right access for every person"
              description="An admin gives each person one of four roles. Each role sees what it needs, and nothing it shouldn't change."
            />
          </Reveal>
          <ul className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {ROLE_CARDS.map((r, i) => (
              <Reveal as="li" key={r.role} delay={i * 80} className="group">
                <article className="relative h-full rounded-2xl border border-slate-200 bg-white p-6 overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-brand-200/80 motion-reduce:hover:translate-y-0">
                  <span className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-brand-600 to-rose-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300" aria-hidden="true" />
                  <RoleBadge role={r.role} />
                  <h3 className="mt-4 text-base font-semibold tracking-tight text-slate-900 group-hover:text-brand-700 transition-colors">{r.title}</h3>
                  <ul className="mt-4 space-y-2.5">
                    {r.can.map((c) => (
                      <li key={c} className="flex items-start gap-2.5 text-sm text-slate-600">
                        <Check className="w-4 h-4 mt-0.5 text-emerald-600 flex-shrink-0" aria-hidden="true" />
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              </Reveal>
            ))}
          </ul>
        </section>

        {/* Closing call to action: a dark band that stays dark in both themes */}
        <section aria-labelledby="cta-heading" className="py-20 lg:py-28">
          <Reveal>
            <div className="relative overflow-hidden rounded-3xl bg-ink-900 border border-ink-800 dark:bg-ink-800 dark:border-ink-700 px-6 py-12 sm:px-12 lg:px-16 lg:py-16 shadow-xl">
              {/* Subtle brand glow + slot-grid texture, echoing a cryo box */}
              <div
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_20%,rgba(225,29,72,0.22),transparent_55%)]"
                aria-hidden="true"
              />
              <div
                className="absolute inset-y-0 right-0 w-1/2 text-white opacity-[0.07] hidden md:block"
                style={{ backgroundImage: 'radial-gradient(circle, currentColor 1.5px, transparent 1.6px)', backgroundSize: '22px 22px' }}
                aria-hidden="true"
              />
              <div className="relative max-w-2xl text-white">
                <p className="text-sm font-medium text-brand-400">Get started</p>
                <h2 id="cta-heading" className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight">
                  Give every sample in your lab a history you can trust.
                </h2>
                <p className="mt-4 text-base sm:text-lg text-ink-300 leading-relaxed">
                  Label it, store it, move it and use it, with every step recorded and every sample one scan away.
                </p>
                <div className="mt-8 flex flex-col sm:flex-row gap-3">
                  {user ? (
                    <Button variant="primary" size="lg" iconRight={ArrowRight} onClick={() => setShowOnboarding(false)} className="w-full sm:w-auto">
                      Go to your workspace
                    </Button>
                  ) : (
                    <Button variant="primary" size="lg" icon={LogIn} onClick={onOpenLogin} className="w-full sm:w-auto">
                      Sign in with email
                    </Button>
                  )}
                  <button
                    type="button"
                    onClick={() => document.getElementById('features-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    className="h-10 px-4 rounded-lg text-sm font-medium text-ink-200 border border-ink-700 hover:bg-ink-800 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink-400"
                  >
                    Explore the features
                  </button>
                </div>
              </div>
            </div>
          </Reveal>
        </section>
      </main>
      )}

      {/* Footer */}
      <footer className="w-full border-t border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-2 md:grid-cols-5 gap-8">
          <div className="col-span-2">
            <Logo subtitle={null} />
            <p className="mt-3 text-sm text-slate-500 leading-relaxed max-w-xs">
              A digital logbook for research samples: where each one is, who moved it, and what it was used for.
            </p>
          </div>
          <nav aria-label="Platform">
            <p className="text-sm font-medium text-slate-900">Platform</p>
            <ul className="mt-3 space-y-2 text-sm">
              {[
                ['home', 'Home'],
                ['features', 'Features'],
                ['how-it-works', 'How It Works'],
                ['solutions', 'Solutions'],
                ['industries', 'Industries']
              ].map(([id, label]) => (
                <li key={id}>
                  <button type="button" onClick={() => navigatePage(id)} className="text-slate-500 hover:text-slate-900 transition-colors">
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Explore">
            <p className="text-sm font-medium text-slate-900">Explore</p>
            <ul className="mt-3 space-y-2 text-sm">
              {[
                ['lab-3d', 'Interactive 3D Lab'],
                ['security', 'Security'],
                ['about', 'About Us'],
                ['resources', 'Resources / FAQ'],
                ['contact', 'Contact / Demo']
              ].map(([id, label]) => (
                <li key={id}>
                  <button type="button" onClick={() => navigatePage(id)} className="text-slate-500 hover:text-slate-900 transition-colors">
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <p className="text-sm font-medium text-slate-900">Account</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                {user ? (
                  <button type="button" onClick={() => setShowOnboarding(false)} className="text-slate-500 hover:text-slate-900 transition-colors">Go to workspace</button>
                ) : (
                  <button type="button" onClick={onOpenLogin} className="text-slate-500 hover:text-slate-900 transition-colors">Sign in</button>
                )}
              </li>
              <li className="flex items-center gap-2 text-slate-500">
                <span>Theme</span>
                <ThemeToggle />
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-100">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <p>LabLedger · research sample tracking</p>
            <p>Built with React, Node.js, Express and MongoDB.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
