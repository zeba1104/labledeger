import React, { useState, useEffect } from 'react';
import {
  FlaskConical,
  Box,
  ArrowRightLeft,
  ArrowRight,
  History,
  Thermometer,
  QrCode,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Mail,
  ChevronRight
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  Page, PageHeader, Card, CardHeader, StatCard, Badge, Dot, Button, EmptyState, Skeleton, Alert,
  Tabs, SegmentedControl, FilterChips, useToast
} from '../ui';
import {
  TONE_BAR, sampleTypeTone, auditActionTone, transferStatusTone, formatDate, formatDateTime
} from '../../lib/statusStyles';

function useCountUp(target, active, duration = 650) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!active) return;
    const numeric = Number(target) || 0;
    const prefersReduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || numeric === 0) {
      setVal(numeric);
      return;
    }
    let startTime = null;
    let rafId = null;
    const step = (ts) => {
      if (!startTime) startTime = ts;
      const progress = Math.min((ts - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setVal(Math.round(numeric * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };
    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [target, active, duration]);
  return val;
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

// Hardcoded example readings. Not connected to any sensor.
const DEMO_FREEZERS = [
  { name: 'Ultra-low freezer 1', location: 'Main bio-repository, room 104', temp: '-80°C' },
  { name: 'Ultra-low freezer 2', location: 'Backup cryo suite, room 104', temp: '-80°C' },
  { name: 'Enzyme storage freezer', location: 'Genomics suite, room 202', temp: '-20°C' },
];

// How many rows the inbox shows before linking out
const INBOX_LIMIT = 6;

// Key read by TransferLogView on mount to open the Approvals tab
const TRANSFERS_TAB_KEY = 'labledger_transfers_tab';

const EMPTY_ALERTS = { expiringSoon: [], expired: [], expiringCount: 0, expiredCount: 0 };

export default function Dashboard({
  setActiveView,
  onOpenNewSample,
  onOpenQRScanner,
  onOpenSampleDetails
}) {
  const { user, permissions } = useAuth();
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [expiryAlerts, setExpiryAlerts] = useState(EMPTY_ALERTS);
  const [pendingTransfers, setPendingTransfers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dispatchingEmails, setDispatchingEmails] = useState(false);
  const [emailAlertSuccess, setEmailAlertSuccess] = useState('');
  const [error, setError] = useState('');
  const [inboxTab, setInboxTab] = useState('all');
  const [inventoryMode, setInventoryMode] = useState('journey');
  const [activityFilter, setActivityFilter] = useState('');

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      setError('');
      const [statsRes, alertsRes, pendingRes] = await Promise.all([
        api.getStats(),
        api.getExpiringAlerts(7).catch(() => EMPTY_ALERTS),
        api.getTransfers({ status: 'Pending Approval' }).catch(() => [])
      ]);
      setStats(statsRes);
      setExpiryAlerts(alertsRes || EMPTY_ALERTS);
      setPendingTransfers(Array.isArray(pendingRes) ? pendingRes : []);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  };

  const handleTriggerEmailAlerts = async () => {
    try {
      setDispatchingEmails(true);
      setEmailAlertSuccess('');
      const res = await api.triggerExpiryCron(7);
      const count = res?.result?.dispatchResults?.length || 0;
      setEmailAlertSuccess(`Expiry check finished. Emailed ${count} sample owner${count === 1 ? '' : 's'}.`);
      setTimeout(() => setEmailAlertSuccess(''), 7000);
    } catch (err) {
      toast.error("Couldn't send alert emails", `${err.message || 'Unknown error'}. Try again in a moment.`);
    } finally {
      setDispatchingEmails(false);
    }
  };

  // Admins jump straight to the Approvals tab of the transfer log
  const openTransferApprovals = () => {
    try {
      sessionStorage.setItem(TRANSFERS_TAB_KEY, 'approvals');
    } catch {
      // Storage can be blocked; the transfer log then opens on its default tab
    }
    setActiveView('transfers');
  };

  const metrics = stats?.metrics || {
    totalSamples: 0,
    activeStoredSamples: 0,
    totalTransfers: 0,
    totalExperiments: 0,
    totalAuditEntries: 0,
    occupancyRate: 0,
    totalStorageSlots: 0
  };

  const animatedTotalSamples = useCountUp(metrics.totalSamples, !loading);
  const animatedOccupancy = useCountUp(metrics.occupancyRate, !loading);
  const animatedTransfers = useCountUp(metrics.totalTransfers, !loading);
  const animatedAudits = useCountUp(metrics.totalAuditEntries, !loading);

  if (loading) {
    return (
      <Page className="space-y-8">
        <Skeleton className="h-16 rounded-xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-56 rounded-xl" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="lg:col-span-2 h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
        <Skeleton className="h-64 rounded-xl" />
      </Page>
    );
  }

  /* ---------- Needs attention ---------- */
  const expiredItems = (expiryAlerts.expired || []).map(s => ({ ...s, _state: 'expired' }));
  const expiringItems = (expiryAlerts.expiringSoon || []).map(s => ({ ...s, _state: 'soon' }));
  const attentionItems = [...expiredItems, ...expiringItems];

  // Admins see every request waiting for them; everyone else sees their own requests, read-only
  const canApprove = permissions.canApproveTransfer;
  const approvalItems = canApprove
    ? pendingTransfers
    : pendingTransfers.filter((t) => t.movedBy === user?.name);

  const inboxTotal = attentionItems.length + approvalItems.length;

  // "All": expired first, then approvals, then samples expiring soon
  const inboxRows = (() => {
    const sampleRow = (s) => ({ kind: 'sample', key: `${s._state}-${s.sampleId || s._id}`, item: s });
    const approvalRow = (t) => ({ kind: 'approval', key: `transfer-${t._id}`, item: t });
    if (inboxTab === 'samples') return attentionItems.map(sampleRow);
    if (inboxTab === 'approvals') return approvalItems.map(approvalRow);
    return [...expiredItems.map(sampleRow), ...approvalItems.map(approvalRow), ...expiringItems.map(sampleRow)];
  })();
  const visibleInboxRows = inboxRows.slice(0, INBOX_LIMIT);
  const hiddenSamples = inboxTab !== 'approvals' && attentionItems.length > visibleInboxRows.filter(r => r.kind === 'sample').length;
  const hiddenApprovals = inboxTab !== 'samples' && approvalItems.length > visibleInboxRows.filter(r => r.kind === 'approval').length;

  /* ---------- Inventory ---------- */
  const typeCounts = stats?.typeCounts || {};
  const flaggedCount = (expiryAlerts.expiringCount || 0) + (expiryAlerts.expiredCount || 0);
  const journeyStages = [
    {
      step: 1,
      label: 'Registered',
      count: metrics.totalSamples,
      sub: 'Labelled with an ID and QR code',
      pct: metrics.totalSamples > 0 ? 100 : 0,
      tone: 'neutral',
      view: 'samples'
    },
    {
      step: 2,
      label: 'In storage',
      count: metrics.activeStoredSamples,
      sub: 'Placed in a freezer slot',
      pct: metrics.totalSamples > 0 ? Math.round((metrics.activeStoredSamples / metrics.totalSamples) * 100) : 0,
      tone: 'success',
      view: 'storage'
    },
    {
      step: 3,
      label: 'Moved or used',
      count: metrics.totalTransfers,
      sub: `Transfers · ${metrics.totalExperiments} linked experiment${metrics.totalExperiments === 1 ? '' : 's'}`,
      pct: metrics.totalSamples > 0 ? Math.min(100, Math.round(((metrics.totalTransfers + metrics.totalExperiments) / (metrics.totalSamples * 2)) * 100)) : 0,
      tone: 'warning',
      view: 'transfers'
    },
    {
      step: 4,
      label: 'Flagged',
      count: flaggedCount,
      sub: `${expiryAlerts.expiredCount || 0} expired · ${expiryAlerts.expiringCount || 0} expiring`,
      pct: metrics.totalSamples > 0 ? Math.min(100, Math.round((flaggedCount / metrics.totalSamples) * 100)) : 0,
      tone: flaggedCount > 0 ? 'danger' : 'neutral',
      view: 'samples'
    }
  ];

  /* ---------- Activity ---------- */
  const recentTransfers = stats?.recentTransfers || [];
  const recentAudit = stats?.recentAudit || [];
  const activityFeed = [
    ...recentTransfers.map((t) => ({ kind: 'transfer', key: `t-${t._id}`, date: t.date, item: t })),
    ...recentAudit.map((a) => ({ kind: 'audit', key: `a-${a._id}`, date: a.timestamp, item: a })),
  ]
    .filter((e) => !activityFilter || e.kind === activityFilter)
    .sort((a, b) => (new Date(b.date).getTime() || 0) - (new Date(a.date).getTime() || 0));

  return (
    <Page className="space-y-8 animate-fade-in">
      {error && (
        <Alert tone="danger" icon={AlertTriangle} title="Some dashboard data couldn't load" action={<Button size="sm" onClick={loadDashboardData}>Retry</Button>}>
          {error}
        </Alert>
      )}

      {/* 1. Greeting and actions */}
      <PageHeader
        eyebrow={`${getGreeting()}, ${user?.name?.split(' ').slice(0, 2).join(' ') || ''}`}
        title="Lab overview"
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-xs font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
              Registry synced
            </span>
            <span className="font-semibold text-slate-700">{user?.role}</span>
            {user?.department && <span className="text-slate-400">· {user.department}</span>}
          </span>
        }
        actions={
          <>
            <Button icon={Box} onClick={() => setActiveView('storage')}>Storage map</Button>
            <Button icon={QrCode} onClick={onOpenQRScanner}>Scan QR</Button>
            {permissions.canRegisterSample && (
              <Button variant="primary" icon={Plus} onClick={onOpenNewSample}>New sample</Button>
            )}
          </>
        }
      />

      {/* 2. Key metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Samples" value={animatedTotalSamples} sub={`${metrics.activeStoredSamples} stored`} icon={FlaskConical} onClick={() => setActiveView('samples')} />
        <StatCard label="Storage used" value={`${animatedOccupancy}%`} sub={`of ${metrics.totalStorageSlots} slots`} icon={Box} onClick={() => setActiveView('storage')} bar={metrics.occupancyRate} />
        <StatCard label="Transfers" value={animatedTransfers} sub="Logged moves" icon={ArrowRightLeft} onClick={() => setActiveView('transfers')} />
        <StatCard label="Audit entries" value={animatedAudits} sub="Append-only log" icon={History} onClick={() => setActiveView('audit')} />
      </div>

      {/* 3. Needs attention inbox */}
      <Card as="section" padding="none" className="overflow-hidden" aria-labelledby="attention-heading">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-4 sm:px-6 pt-6 pb-2">
          <div className="flex items-start gap-3 min-w-0">
            <span
              className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 border ${
                inboxTotal > 0
                  ? 'bg-amber-50 border-amber-200/80 text-amber-600'
                  : 'bg-emerald-50 border-emerald-200/80 text-emerald-600'
              }`}
              aria-hidden="true"
            >
              {inboxTotal > 0 ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            </span>
            <div className="min-w-0">
              <h2 id="attention-heading" className="font-display text-[15px] font-bold tracking-tight text-slate-900">Needs attention</h2>
              <p className="text-xs text-slate-500 mt-0.5">A daily check at 08:00 emails the owners of expiring samples.</p>
            </div>
          </div>
          <Button size="sm" icon={Mail} loading={dispatchingEmails} onClick={handleTriggerEmailAlerts} className="self-start sm:self-auto">
            {dispatchingEmails ? 'Sending…' : 'Email owners now'}
          </Button>
        </div>

        <Tabs
          className="px-1 sm:px-3"
          value={inboxTab}
          onChange={setInboxTab}
          tabs={[
            { id: 'all', label: 'All', count: inboxTotal },
            { id: 'samples', label: 'Samples', count: attentionItems.length },
            { id: 'approvals', label: 'Approvals', count: approvalItems.length },
          ]}
        />

        {emailAlertSuccess && (
          <div className="px-4 sm:px-6 py-2 bg-emerald-50 border-b border-emerald-100 text-emerald-800 text-xs font-medium flex items-center gap-2 animate-fade-in" role="status">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" aria-hidden="true" />
            <span>{emailAlertSuccess}</span>
          </div>
        )}

        {inboxTotal === 0 ? (
          <EmptyState
            compact
            icon={CheckCircle2}
            title="All clear"
            description="No samples are expired or expiring this week, and no transfers are waiting for approval."
          />
        ) : visibleInboxRows.length === 0 ? (
          <EmptyState
            compact
            icon={CheckCircle2}
            title={inboxTab === 'samples' ? 'No samples need attention' : 'No transfers waiting'}
            description={
              inboxTab === 'samples'
                ? 'Nothing is expired or expiring in the next 7 days.'
                : canApprove
                  ? 'There are no transfer requests to review.'
                  : 'You have no transfer requests waiting for an admin.'
            }
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {visibleInboxRows.map((row) =>
              row.kind === 'sample' ? (
                <SampleAttentionRow key={row.key} sample={row.item} onOpen={onOpenSampleDetails} />
              ) : (
                <ApprovalRow key={row.key} transfer={row.item} canApprove={canApprove} onReview={openTransferApprovals} />
              )
            )}
          </ul>
        )}

        {(hiddenSamples || hiddenApprovals) && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 sm:px-6 py-4 border-t border-slate-100">
            {hiddenSamples && (
              <Button variant="link" size="sm" onClick={() => setActiveView('samples')}>
                View all {attentionItems.length} samples in the registry
              </Button>
            )}
            {hiddenApprovals && (
              <Button variant="link" size="sm" onClick={canApprove ? openTransferApprovals : () => setActiveView('transfers')}>
                View all {approvalItems.length} {canApprove ? 'approvals' : 'requests'}
              </Button>
            )}
          </div>
        )}
      </Card>

      {/* 4. Inventory + freezer status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card padding="none" className="lg:col-span-2">
          <CardHeader
            border={false}
            className="sm:px-6 pt-6 pb-0"
            title="Inventory"
            description={inventoryMode === 'journey' ? 'Where samples are, from registration to expiry review' : 'Share of all registered samples'}
            actions={
              <SegmentedControl
                size="sm"
                ariaLabel="Inventory view"
                value={inventoryMode}
                onChange={setInventoryMode}
                options={[
                  { value: 'journey', label: 'Journey' },
                  { value: 'types', label: 'By type' },
                ]}
              />
            }
          />

          {inventoryMode === 'journey' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 px-4 sm:px-6 py-5">
              {journeyStages.map((s) => (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => setActiveView(s.view)}
                  className="group text-left rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 hover:bg-white hover:border-brand-200/90 hover:shadow-sm transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-slate-700 group-hover:text-slate-900">
                      <span className="w-5 h-5 rounded-md bg-white border border-slate-200 text-[11px] font-mono font-semibold text-slate-500 flex items-center justify-center tabular-nums">
                        {s.step}
                      </span>
                      {s.label}
                    </span>
                    <span className="font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums">{s.count}</span>
                  </div>
                  <div className="mt-2.5 h-1.5 rounded-full bg-slate-200/70 overflow-hidden">
                    <div
                      className={`h-full rounded-full stage-progress-fill ${TONE_BAR[s.tone] || TONE_BAR.neutral}`}
                      style={{ width: `${Math.max(0, Math.min(s.pct, 100))}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-slate-500">{s.sub}</p>
                </button>
              ))}
            </div>
          ) : Object.keys(typeCounts).length === 0 ? (
            <EmptyState compact icon={FlaskConical} title="No samples yet" description="Registered samples will be grouped by type here." />
          ) : (
            <ul className="px-4 sm:px-6 py-6 space-y-4">
              {Object.entries(typeCounts).map(([type, count]) => {
                const percent = Math.round((count / (metrics.totalSamples || 1)) * 100);
                const tone = sampleTypeTone(type);
                return (
                  <li key={type}>
                    <div className="flex items-center justify-between gap-4 text-[13px]">
                      <span className="flex items-center gap-2 min-w-0">
                        <Dot tone={tone} />
                        <span className="font-medium text-slate-900 truncate">{type}</span>
                      </span>
                      <span className="flex items-center gap-4 flex-shrink-0 tabular-nums">
                        <span className="text-slate-500">{count} {count === 1 ? 'sample' : 'samples'}</span>
                        <span className="w-10 text-right font-medium text-slate-700">{percent}%</span>
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ease-out ${TONE_BAR[tone] || TONE_BAR.neutral}`}
                        style={{ width: `${Math.min(percent, 100)}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* Freezer status: compact, links to the storage map */}
        <Card padding="none" className="flex flex-col">
          <div className="flex items-start justify-between gap-2 px-4 sm:px-6 pt-6">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-sky-50 border border-sky-200/80 text-sky-600 flex items-center justify-center flex-shrink-0" aria-hidden="true">
                <Thermometer className="w-4 h-4" />
              </span>
              <h2 className="font-display text-[15px] font-bold tracking-tight text-slate-900 truncate">Freezer status</h2>
            </div>
            <Badge tone="neutral" size="sm" className="flex-shrink-0">Demo data</Badge>
          </div>
          <p className="px-4 sm:px-6 mt-2 text-xs text-slate-500">Example readings, not connected to sensors</p>
          <ul className="px-4 sm:px-6 py-4 space-y-2.5 flex-1">
            {DEMO_FREEZERS.map((f) => (
              <li key={f.name} className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50/80 border border-slate-200/70" title={f.location}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <Dot tone="success" className="flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-slate-800 truncate">{f.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{f.location}</p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200/80 font-mono text-xs font-semibold tabular-nums flex-shrink-0">{f.temp}</span>
              </li>
            ))}
          </ul>
          <div className="px-4 sm:px-6 py-4 border-t border-slate-100">
            <Button variant="link" size="sm" iconRight={ChevronRight} onClick={() => setActiveView('storage')}>
              Open storage map
            </Button>
          </div>
        </Card>
      </div>

      {/* 5. Activity feed */}
      <Card padding="none" className="overflow-hidden">
        <CardHeader
          className="sm:px-6"
          title="Activity"
          description="Latest transfers and recorded actions"
          actions={
            <FilterChips
              ariaLabel="Filter activity"
              value={activityFilter}
              onChange={setActivityFilter}
              options={[
                { value: '', label: 'All' },
                { value: 'transfer', label: 'Transfers' },
                { value: 'audit', label: 'Audit' },
              ]}
            />
          }
        />
        {activityFeed.length === 0 ? (
          <EmptyState
            compact
            icon={activityFilter === 'audit' ? History : ArrowRightLeft}
            title="No activity yet"
            description="Sample moves and every recorded change will appear here."
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {activityFeed.map((e) => (e.kind === 'transfer'
              ? <TransferActivityRow key={e.key} transfer={e.item} />
              : <AuditActivityRow key={e.key} entry={e.item} />
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 sm:px-6 py-4 border-t border-slate-100">
          {activityFilter !== 'audit' && (
            <Button variant="link" size="sm" onClick={() => setActiveView('transfers')}>Open transfer log</Button>
          )}
          {activityFilter !== 'transfer' && (
            <Button variant="link" size="sm" onClick={() => setActiveView('audit')}>Open audit history</Button>
          )}
        </div>
      </Card>
    </Page>
  );
}

/* ---------------- Rows ---------------- */

function SampleAttentionRow({ sample, onOpen }) {
  const isExpired = sample._state === 'expired';
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen && onOpen(sample)}
        className="w-full flex items-center gap-4 px-4 sm:px-6 py-4 text-left hover:bg-slate-50 transition-colors group focus:outline-none focus-visible:bg-slate-50"
      >
        <Dot tone={isExpired ? 'danger' : 'warning'} className="flex-shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200/70">{sample.sampleId}</span>
            <span className="text-[13px] font-semibold text-slate-900 group-hover:text-brand-700 transition-colors truncate">{sample.name}</span>
          </span>
          {sample.storagePath && (
            <span className="block mt-1 text-xs text-slate-500 truncate">{sample.storagePath}</span>
          )}
        </span>
        <span className={`text-xs font-semibold whitespace-nowrap ${isExpired ? 'text-danger-600' : 'text-amber-700'}`}>
          {isExpired
            ? 'Expired'
            : sample.daysRemaining <= 0 ? 'Expires today' : `${sample.daysRemaining}d left`}
        </span>
        <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-brand-600 transition-colors flex-shrink-0" aria-hidden="true" />
      </button>
    </li>
  );
}

function ApprovalRow({ transfer: t, canApprove, onReview }) {
  return (
    <li className="flex items-center gap-4 px-4 sm:px-6 py-4">
      <Dot tone="warning" className="flex-shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
          <span className="font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200/70">{t.sampleId}</span>
          <span className="inline-flex flex-wrap items-center gap-x-1 gap-y-0.5 min-w-0 text-slate-700">
            <span className="break-words text-slate-500">{t.sourceLocation || 'Unassigned'}</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" aria-label="to" />
            <span className="break-words font-semibold text-slate-900">{t.targetLocation}</span>
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Requested by <span className="font-medium text-slate-700">{t.movedBy}</span>
          <span className="text-slate-400"> · {formatDate(t.date)}</span>
        </p>
      </div>
      {canApprove ? (
        <Button size="sm" onClick={onReview} className="flex-shrink-0">Review</Button>
      ) : (
        <Badge tone="warning" size="sm" className="flex-shrink-0">Awaiting admin</Badge>
      )}
    </li>
  );
}

function TransferActivityRow({ transfer: t }) {
  return (
    <li className="flex items-start gap-3.5 px-4 sm:px-6 py-4 hover:bg-slate-50/70 transition-colors">
      <span className="w-7 h-7 rounded-lg bg-amber-50 border border-amber-200/70 text-amber-600 flex items-center justify-center flex-shrink-0 mt-0.5" aria-label="Transfer">
        <ArrowRightLeft className="w-3.5 h-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200/70 flex-shrink-0">{t.sampleId}</span>
            <span className="text-[13px] font-semibold text-slate-900 truncate">{t.sampleName}</span>
          </div>
          {t.status && <Badge tone={transferStatusTone(t.status)} size="sm" className="flex-shrink-0">{t.status}</Badge>}
        </div>
        <p className="mt-1 text-xs text-slate-500 break-words">
          To <span className="font-medium text-slate-700">{t.targetLocation}</span> by <span className="font-medium text-slate-700">{t.movedBy}</span>
          <span className="text-slate-400"> · {formatDateTime(t.date)}</span>
        </p>
        {t.reason && <p className="mt-1 text-xs text-slate-400 truncate">Reason: {t.reason}</p>}
      </div>
    </li>
  );
}

function AuditActivityRow({ entry: a }) {
  return (
    <li className="flex items-start gap-3.5 px-4 sm:px-6 py-4 hover:bg-slate-50/70 transition-colors">
      <span className="w-7 h-7 rounded-lg bg-slate-100 border border-slate-200/80 text-slate-500 flex items-center justify-center flex-shrink-0 mt-0.5" aria-label="Audit entry">
        <History className="w-3.5 h-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <Badge tone={auditActionTone(a.action)} size="sm" className="font-mono">{a.action}</Badge>
            <span className="text-[13px] font-semibold text-slate-900 truncate">{a.performedBy}</span>
          </div>
          <span className="hidden sm:inline text-xs text-slate-400 tabular-nums whitespace-nowrap flex-shrink-0">{formatDateTime(a.timestamp)}</span>
        </div>
        {a.details && <p className="mt-1 text-xs text-slate-600 leading-relaxed break-words">{a.details}</p>}
        <p className="sm:hidden mt-1 text-xs text-slate-400 tabular-nums">{formatDateTime(a.timestamp)}</p>
      </div>
    </li>
  );
}
