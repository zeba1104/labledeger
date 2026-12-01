import React, { useState, useEffect, Suspense, lazy } from 'react';
import {
  QrCode,
  ArrowRightLeft,
  ArrowRight,
  FileText,
  History,
  Printer,
  Thermometer,
  Layers,
  AlertTriangle,
  ChevronUp,
  ChevronDown,
  ArrowLeft,
  Maximize2,
  Link2,
} from 'lucide-react';
import { sampleUrl } from '../../lib/router';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import ChainOfCustodyTimeline from '../common/ChainOfCustodyTimeline';
import {
  Modal,
  Button,
  IconButton,
  Badge,
  StatusBadge,
  RoleBadge,
  ExpiryBadge,
  Card,
  DataItem,
  Tabs,
  Alert,
  EmptyState,
  Skeleton,
  Page,
  useToast,
} from '../ui';
import { getTubeFill } from '../../lib/tube';

// three.js loads only when a sample window is opened
const SampleTube3D = lazy(() => import('../three/SampleTube3D'));
import {
  getExpiryInfo,
  sampleTypeTone,
  transferStatusTone,
  formatDateTime,
} from '../../lib/statusStyles';

export default function SampleDetailsModal({
  sample: initialSample,
  onClose,
  onOpenTransfer,
  onOpenPrintSheet,
  list = [],        // samples in the order the user was browsing (registry) for Previous / Next
  onNavigate,       // (sample) => void, open another sample in this panel
  mode = 'drawer',  // 'drawer' = side panel over the current view; 'page' = full page at /samples/:id
  onBack,           // page mode: back to the registry
  onOpenFullPage,   // drawer mode: (sample) => void, open the full page
}) {
  const { permissions } = useAuth();
  const toast = useToast();
  const isPage = mode === 'page';
  const [loadError, setLoadError] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('chain'); // 'chain', 'transfers', 'experiments', 'audit'

  // Load the full record; when switching samples, drop the old data first and
  // ignore late responses so the panel never shows the previous sample's details.
  useEffect(() => {
    if (!initialSample) return undefined;
    let cancelled = false;
    setData(null);
    setLoadError('');
    setLoading(true);
    api.getSampleById(initialSample.sampleId || initialSample._id)
      .then((res) => { if (!cancelled) setData(res); })
      .catch((err) => {
        console.error('Error fetching sample full story:', err);
        if (!cancelled) setLoadError(err.status === 404 ? 'not-found' : (err.message || 'Could not load this sample.'));
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [initialSample]);

  // Previous / Next through the list the user came from
  const index = initialSample ? list.findIndex((s) => s._id === initialSample._id) : -1;
  const prevSample = index > 0 ? list[index - 1] : null;
  const nextSample = index >= 0 && index < list.length - 1 ? list[index + 1] : null;
  useEffect(() => {
    if (!initialSample || !onNavigate) return undefined;
    const onKey = (e) => {
      if (!e.altKey) return;
      if (e.key === 'ArrowUp' && prevSample) { e.preventDefault(); onNavigate(prevSample); }
      if (e.key === 'ArrowDown' && nextSample) { e.preventDefault(); onNavigate(nextSample); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [initialSample, prevSample, nextSample, onNavigate]);

  if (!initialSample) return null;

  const sample = data?.sample || initialSample;
  const transfers = data?.transfers || [];
  const experiments = data?.experiments || [];
  const auditLogs = data?.auditLogs || [];

  // Expiry status (UTC whole days, expiring soon = within 7 days)
  const expiryInfo = getExpiryInfo(sample.expiryDate);
  const tubeFill = getTubeFill(sample);

  const tabs = [
    { id: 'chain', label: 'Chain of custody', icon: Layers },
    { id: 'transfers', label: 'Transfers', icon: ArrowRightLeft, count: transfers.length },
    { id: 'experiments', label: 'Experiments', icon: FileText, count: experiments.length },
    { id: 'audit', label: 'Audit trail', icon: History, count: auditLogs.length },
  ];

  const headerExtra = (
    <>
      {sample.type && <Badge tone={sampleTypeTone(sample.type)}>{sample.type}</Badge>}
      <StatusBadge status={sample.status || 'Stored'} />
      <Badge tone="neutral" icon={Thermometer}>{sample.temperatureReq || '-80°C'}</Badge>
      <ExpiryBadge expiryDate={sample.expiryDate} size="md" />
    </>
  );

  const copyLink = async () => {
    const url = sampleUrl(sample.sampleId);
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link copied', url);
    } catch {
      toast.info('Copy this link', url);
    }
  };

  const headerActions = (
    <>
      {!isPage && onNavigate && list.length > 1 && index >= 0 && (
        <div className="hidden sm:flex items-center gap-0.5 mr-1" aria-label="Browse samples">
          <IconButton icon={ChevronUp} label="Previous sample (Alt+↑)" disabled={!prevSample} onClick={() => prevSample && onNavigate(prevSample)} />
          <span className="text-xs text-slate-500 tabular-nums px-1">{index + 1} / {list.length}</span>
          <IconButton icon={ChevronDown} label="Next sample (Alt+↓)" disabled={!nextSample} onClick={() => nextSample && onNavigate(nextSample)} />
        </div>
      )}
      {!isPage && onOpenFullPage && sample.sampleId && (
        <IconButton icon={Maximize2} label="Open full page" onClick={() => onOpenFullPage(sample)} />
      )}
      {sample.sampleId && <IconButton icon={Link2} label="Copy link to this sample" onClick={copyLink} />}
      <Button
        size="sm"
        icon={Printer}
        onClick={() => onOpenPrintSheet([sample])}
        aria-label="Print label"
        title="Print label"
      >
        <span className="hidden sm:inline">Print label</span>
      </Button>

      {permissions.canCreateTransfer && (
        <Button
          size="sm"
          variant="primary"
          icon={ArrowRightLeft}
          onClick={() => onOpenTransfer(sample)}
          aria-label="Move sample"
          title="Move sample"
        >
          <span className="hidden sm:inline">Move sample</span>
        </Button>
      )}
    </>
  );

  const expiryValue = expiryInfo ? (
    <span>
      {expiryInfo.formattedDate}{' '}
      <span
        className={`font-normal ${
          expiryInfo.isExpired
            ? 'text-danger-700'
            : expiryInfo.isExpiringSoon
            ? 'text-amber-700'
            : 'text-slate-500'
        }`}
      >
        ({expiryInfo.isExpired ? `expired ${Math.abs(expiryInfo.days)}d ago` : `${expiryInfo.days}d left`})
      </span>
    </span>
  ) : (
    <span className="font-normal text-slate-500">No expiry set</span>
  );

  // Page mode: a sample link that doesn't exist (or failed to load)
  if (isPage && loadError) {
    return (
      <Page>
        <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={onBack} className="-ml-2">Back to registry</Button>
        <Card padding="none">
          <EmptyState
            icon={FileText}
            title={loadError === 'not-found' ? 'Sample not found' : 'This sample could not be loaded'}
            description={loadError === 'not-found' ? `There is no sample with the ID ${initialSample.sampleId}. It may have been deleted, or the link is mistyped.` : loadError}
            action={<Button onClick={onBack}>Go to the registry</Button>}
          />
        </Card>
      </Page>
    );
  }

  // Same content in two frames: a side panel, or a full page with its own URL
  const frame = (children) => (isPage ? (
    <Page>
      <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={onBack} className="-ml-2">Back to registry</Button>
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-sm text-slate-500">{sample.sampleId}</p>
          <h1 className="text-2xl sm:text-[26px] font-semibold tracking-tight text-slate-900 mt-0.5">
            {sample.name || (loading ? 'Loading…' : sample.sampleId)}
          </h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">{headerExtra}</div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">{headerActions}</div>
      </div>
      <Card padding="none">{children}</Card>
    </Page>
  ) : (
    <Modal
      open={Boolean(initialSample)}
      onClose={onClose}
      variant="drawer"
      size="xl"
      title={sample.name}
      description={<span className="font-mono">{sample.sampleId}</span>}
      headerExtra={headerExtra}
      headerActions={headerActions}
      bodyClassName=""
    >
      {children}
    </Modal>
  ));

  return frame(
    <>
      {/* Tabs stay visible while the body scrolls (below the top bar in page mode) */}
      <div className={`sticky z-10 bg-white px-5 sm:px-6 pt-1 ${isPage ? 'top-16 rounded-t-xl' : 'top-0'}`}>
        <Tabs tabs={tabs} value={activeTab} onChange={setActiveTab} />
      </div>

      <div className="px-5 sm:px-6 py-5" aria-busy={loading || undefined}>
        {activeTab === 'chain' && (
          <div className="space-y-6">
            {/* Identity and metadata */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* 3D tube + fill level + QR label */}
              <Card padding="md" className="flex flex-col">
                <div className="relative h-52 -mx-1 -mt-1 rounded-lg bg-slate-50 border border-slate-100 overflow-hidden">
                  <Suspense fallback={<Skeleton className="absolute inset-0 rounded-none" />}>
                    <SampleTube3D sample={sample} className="absolute inset-0" />
                  </Suspense>
                  <span className="absolute left-2 bottom-2 text-[11px] text-slate-400 pointer-events-none select-none">Drag to turn</span>
                </div>

                <div className="mt-3">
                  {tubeFill.fill != null ? (
                    <>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs text-slate-500">Fill level</span>
                        <span className="text-[13px] font-medium text-slate-900 tabular-nums">{Math.round(tubeFill.fill * 100)}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.round(tubeFill.fill * 100)}%` }} />
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500">
                        {tubeFill.label}
                        {tubeFill.estimated && <span className="text-slate-400"> · estimated, container size not set</span>}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-slate-500">
                      {tubeFill.label} · fill level isn't shown for count or mass units
                    </p>
                  )}
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100 flex items-center gap-3">
                  <div className="w-20 h-20 rounded-lg border border-slate-200 overflow-hidden flex-shrink-0">
                    {sample.qrCodeData ? (
                      <img
                        src={sample.qrCodeData}
                        alt={`QR code for ${sample.sampleId}`}
                        className="w-full h-full object-contain p-1.5 bg-white"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-slate-50">
                        <QrCode className="w-8 h-8 text-slate-300" aria-hidden="true" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="block font-mono text-[13px] font-semibold text-slate-900 truncate">{sample.sampleId}</span>
                    <span className="block text-xs text-slate-500 mt-0.5">Scan to open this sample</span>
                  </div>
                </div>
              </Card>

              {/* Metadata */}
              <Card padding="md" className="md:col-span-2 space-y-4">
                <h3 className="text-[13px] font-semibold text-slate-900">Sample details</h3>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5">
                  <DataItem label="Quantity">{sample.quantity} {sample.unit}</DataItem>
                  <DataItem label="Concentration / purity">{sample.concentration || 'N/A'}</DataItem>
                  <DataItem label="Donor / batch">{sample.donorId || 'Unspecified'}</DataItem>
                  <DataItem label="Temperature">{sample.temperatureReq || '-80°C'}</DataItem>
                  <DataItem label="Registered by">
                    {sample.registeredBy}{sample.registeredRole ? ` (${sample.registeredRole})` : ''}
                  </DataItem>
                  <DataItem label="Registered on">{formatDateTime(sample.createdAt)}</DataItem>
                  <DataItem label="Expiry date">{expiryValue}</DataItem>
                  {sample.storagePath && <DataItem label="Location">{sample.storagePath}</DataItem>}
                </dl>

                {expiryInfo && (expiryInfo.isExpired || expiryInfo.isExpiringSoon) && (
                  <Alert
                    tone={expiryInfo.isExpired ? 'danger' : 'warning'}
                    icon={AlertTriangle}
                    title={expiryInfo.isExpired ? 'Sample expired' : 'Expiring soon'}
                  >
                    {expiryInfo.isExpired
                      ? `This sample passed its storage limit on ${expiryInfo.formattedDate}. Quarantine it and log the disposal.`
                      : expiryInfo.days === 0
                      ? `This sample expires today (${expiryInfo.formattedDate}). Use it, replace the stock or schedule the assay.`
                      : `This sample expires in ${expiryInfo.days} day${expiryInfo.days === 1 ? '' : 's'}, on ${expiryInfo.formattedDate}. Use it, replace the stock or schedule the assay.`}
                  </Alert>
                )}

                {sample.notes && (
                  <div className="pt-3 border-t border-slate-100">
                    <p className="text-xs text-slate-500">Notes</p>
                    <p className="mt-0.5 text-[13px] text-slate-700 leading-relaxed whitespace-pre-line">{sample.notes}</p>
                  </div>
                )}
              </Card>
            </div>

            {/* Chain of custody timeline */}
            <ChainOfCustodyTimeline
              sample={sample}
              // Only moves that actually happened belong in the custody chain;
              // pending or rejected requests stay visible in the Transfers tab.
              transfers={transfers.filter((t) => !t.status || t.status === 'Completed')}
              auditLogs={auditLogs}
              experiments={experiments}
              onOpenTransfer={permissions.canCreateTransfer ? onOpenTransfer : undefined}
              onOpenPrint={onOpenPrintSheet}
            />
          </div>
        )}

        {activeTab === 'transfers' && (
          <div className="space-y-3">
            {transfers.length === 0 ? (
              <EmptyState
                compact
                icon={ArrowRightLeft}
                title="No transfers yet"
                description="Moves between storage locations will appear here."
              />
            ) : (
              transfers.map(t => (
                <Card key={t._id} padding="sm" className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-slate-900 truncate">
                      Transfer <span className="font-mono font-normal text-slate-500">#{t._id}</span>
                    </span>
                    <Badge tone={transferStatusTone(t.status)} dot>{t.status}</Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
                    <span className="text-slate-500">{t.sourceLocation}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" aria-hidden="true" />
                    <span className="font-medium text-slate-900">{t.targetLocation}</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Moved by {t.movedBy} &middot; Custodian {t.custodian} &middot; {formatDateTime(t.date)}
                  </p>
                  {t.reason && (
                    <p className="text-xs text-slate-600 italic">&ldquo;{t.reason}&rdquo;</p>
                  )}
                </Card>
              ))
            )}
          </div>
        )}

        {activeTab === 'experiments' && (
          <div className="space-y-3">
            {experiments.length === 0 ? (
              <EmptyState
                compact
                icon={FileText}
                title="No linked experiments"
                description="Experiment notes that use this sample will appear here."
              />
            ) : (
              experiments.map(e => (
                <Card key={e._id} padding="sm" className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="text-sm font-semibold text-slate-900">{e.title}</h4>
                    <span className="text-xs text-slate-500 whitespace-nowrap">{e.date}</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {e.protocolName} &middot; {e.author}
                  </p>
                  {e.notes && <p className="text-[13px] text-slate-700 leading-relaxed">{e.notes}</p>}
                  <div className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2.5">
                    <p className="text-xs text-slate-500">Findings</p>
                    <p className="mt-0.5 text-[13px] text-slate-800">{e.results}</p>
                  </div>
                </Card>
              ))
            )}
          </div>
        )}

        {activeTab === 'audit' && (
          <div className="space-y-2">
            {auditLogs.length === 0 ? (
              <EmptyState
                compact
                icon={History}
                title="No audit records"
                description="Every change made to this sample is logged here."
              />
            ) : (
              auditLogs.map(a => (
                <Card key={a._id} padding="sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[13px] font-semibold text-slate-900 truncate">{a.performedBy}</span>
                      {a.performedRole && <RoleBadge role={a.performedRole} size="sm" />}
                    </div>
                    <span className="text-xs text-slate-500">{formatDateTime(a.timestamp)}</span>
                  </div>
                  <p className="text-[13px] text-slate-700">{a.details}</p>
                  {a.changes && (
                    <pre className="mt-2 text-[11px] font-mono whitespace-pre-wrap break-all bg-slate-50 px-2.5 py-2 rounded-md border border-slate-100 text-slate-600">
                      {JSON.stringify(a.changes)}
                    </pre>
                  )}
                </Card>
              ))
            )}
          </div>
        )}
      </div>
    </>
  );
}
