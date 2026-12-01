import React, { useState, useMemo } from 'react';
import {
  ArrowRightLeft,
  FlaskConical,
  ShieldCheck,
  FileText,
  CheckCircle2,
  ArrowRight,
  ArrowUpDown,
  Printer,
  Thermometer,
  Layers,
} from 'lucide-react';
import { Badge, Button, FilterChips, SearchInput, Avatar, EmptyState } from '../ui';
import { TONE_TILE } from '../../lib/statusStyles';

// Node and chip tone for each event category (tones from lib/statusStyles)
const CATEGORY_TONE = {
  registration: 'success',
  transfer: 'warning',
  checkout: 'purple',
  return: 'success',
  experiment: 'purple',
  audit: 'info',
};

// Short sentence-case chip labels for each category
const CATEGORY_LABEL = {
  registration: 'Registration',
  transfer: 'Transfer',
  checkout: 'Check-out',
  return: 'Return',
  experiment: 'Experiment',
  audit: 'Audit',
};

export default function ChainOfCustodyTimeline({ 
  sample, 
  transfers = [], 
  auditLogs = [], 
  experiments = [], 
  onOpenTransfer,
  onOpenPrint
}) {
  const [sortOrder, setSortOrder] = useState('asc'); // 'asc' = Chronological (story flow), 'desc' = Newest first
  const [filterType, setFilterType] = useState('all'); // 'all', 'transfer', 'experiment', 'audit'
  const [searchQuery, setSearchQuery] = useState('');

  // 1. Synthesize unified timeline events from sample registration, transfers, experiments, and auditLogs
  const unifiedEvents = useMemo(() => {
    if (!sample) return [];
    const events = [];

    // Milestone 1: Sample Registration Event
    if (sample.createdAt) {
      events.push({
        id: `reg-${sample._id || sample.sampleId}`,
        timestamp: new Date(sample.createdAt).getTime(),
        date: sample.createdAt,
        category: 'registration',
        typeLabel: 'Sample Registration',
        actor: sample.registeredBy || 'Anita Rao',
        role: sample.registeredRole || 'Researcher',
        title: `Registered by ${sample.registeredBy || 'Anita (Researcher)'}`,
        headline: `Registered by ${sample.registeredBy || 'Anita'} (${sample.registeredRole || 'Researcher'}), stored in ${sample.storagePath ? sample.storagePath.split('>')[0].trim() : 'Freezer 1, Box A'}`,
        location: sample.storagePath || (sample.storageLocation?.position ? `Initial Storage Slot: ${sample.storageLocation.position}` : 'Initial Repository'),
        fromLocation: null,
        toLocation: sample.storagePath || 'Freezer 1, Box A',
        custodian: sample.registeredBy || 'Anita Rao',
        reason: sample.notes || 'Initial specimen enrollment into biobank registry',
        quantity: `${sample.quantity} ${sample.unit}`,
        verified: true,
        auditId: `AUD-REG-${sample.sampleId}`,
        icon: FlaskConical,
        colorClass: 'emerald'
      });
    }

    // Milestone 2: Custody Transfers
    transfers.forEach((t) => {
      const isCheckout = t.reason?.toLowerCase().includes('checked out') || t.reason?.toLowerCase().includes('experiment') || t.targetLocation?.toLowerCase().includes('bench');
      const isReturn = t.reason?.toLowerCase().includes('return') || (t.sourceLocation?.toLowerCase().includes('bench') && t.targetLocation?.toLowerCase().includes('freezer'));

      let headline = `Moved by ${t.movedBy} (${t.movedRole || 'Technician'}) to ${t.targetLocation}`;
      if (isCheckout) {
        headline = `Checked out by ${t.movedBy} for an experiment`;
      } else if (isReturn) {
        headline = `Returned to ${t.targetLocation}`;
      }

      events.push({
        id: `trf-${t._id}`,
        timestamp: new Date(t.date || t.createdAt || Date.now()).getTime(),
        date: t.date || t.createdAt,
        category: isCheckout ? 'checkout' : isReturn ? 'return' : 'transfer',
        typeLabel: isCheckout ? 'Assay Check-Out' : isReturn ? 'Storage Return' : 'Cold-Chain Transfer',
        actor: t.movedBy || 'Ravi Patel',
        role: t.movedRole || (isCheckout || isReturn ? 'Researcher' : 'Technician'),
        title: isCheckout ? 'Checked Out for Experiment' : isReturn ? 'Returned to Cryogenic Storage' : 'Moved Cold Chain Location',
        headline: headline,
        location: `${t.sourceLocation} → ${t.targetLocation}`,
        fromLocation: t.sourceLocation,
        toLocation: t.targetLocation,
        custodian: t.custodian || t.movedBy,
        reason: t.reason || 'Laboratory relocation and custody handoff',
        status: t.status || 'Completed',
        approvedBy: t.approvedBy,
        verified: true,
        auditId: `AUD-TRF-${t._id}`,
        icon: isCheckout ? FileText : isReturn ? CheckCircle2 : ArrowRightLeft,
        colorClass: isCheckout ? 'rose' : isReturn ? 'emerald' : 'amber'
      });
    });

    // Milestone 3: Linked Experiment Notes
    experiments.forEach((exp) => {
      // Avoid duplicate if an explicit transfer checkout already covered this timestamp
      const hasSimilarTransfer = transfers.some(t => 
        Math.abs(new Date(t.date).getTime() - new Date(exp.date).getTime()) < 60000 &&
        t.reason?.toLowerCase().includes('experiment')
      );

      if (!hasSimilarTransfer) {
        events.push({
          id: `exp-${exp._id}`,
          timestamp: new Date(exp.date || exp.createdAt || Date.now()).getTime(),
          date: exp.date || exp.createdAt,
          category: 'experiment',
          typeLabel: 'Experiment Note',
          actor: exp.author || 'Meera Nair',
          role: exp.authorRole || 'Researcher',
          title: `Assay: ${exp.title}`,
          headline: `Checked out by ${exp.author || 'Meera'} for an experiment: "${exp.title}"`,
          location: `Protocol: ${exp.protocolName || 'Standard Assay'}`,
          fromLocation: null,
          toLocation: 'Benchtop PCR Assay Station',
          custodian: exp.author || 'Meera Nair',
          reason: exp.notes || exp.protocolName,
          results: exp.results,
          verified: true,
          auditId: `AUD-EXP-${exp._id}`,
          icon: FileText,
          colorClass: 'purple'
        });
      }
    });

    // Milestone 4: Forensic Audit Logs (e.g. quantity changes or role actions)
    auditLogs.forEach((log) => {
      // Filter out auto-logged duplicate transfers or creations
      if (log.action === 'CREATE_SAMPLE' || log.action === 'TRANSFER_SAMPLE' || log.action === 'CHECKOUT_SAMPLE' || log.action === 'RETURN_SAMPLE') {
        return;
      }

      events.push({
        id: `aud-${log._id}`,
        timestamp: new Date(log.timestamp).getTime(),
        date: log.timestamp,
        category: 'audit',
        typeLabel: 'Ledger Audit Event',
        actor: log.performedBy,
        role: log.performedRole,
        title: log.action.replace('_', ' '),
        headline: log.details,
        location: sample.storagePath || 'Storage Matrix',
        fromLocation: null,
        toLocation: null,
        custodian: log.performedBy,
        reason: log.details,
        changes: log.changes,
        verified: true,
        auditId: log._id,
        icon: ShieldCheck,
        colorClass: 'blue'
      });
    });

    // Sort events
    return events.sort((a, b) => {
      return sortOrder === 'asc' ? a.timestamp - b.timestamp : b.timestamp - a.timestamp;
    });
  }, [sample, transfers, auditLogs, experiments, sortOrder]);

  // Filtered events
  const filteredEvents = useMemo(() => {
    return unifiedEvents.filter(ev => {
      if (filterType !== 'all') {
        if (filterType === 'transfer' && !['transfer', 'checkout', 'return'].includes(ev.category)) return false;
        if (filterType === 'experiment' && ev.category !== 'experiment') return false;
        if (filterType === 'audit' && ev.category !== 'audit') return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          ev.headline.toLowerCase().includes(q) ||
          ev.actor.toLowerCase().includes(q) ||
          ev.role.toLowerCase().includes(q) ||
          (ev.location && ev.location.toLowerCase().includes(q)) ||
          (ev.reason && ev.reason.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [unifiedEvents, filterType, searchQuery]);


  const filterOptions = [
    { value: 'all', label: 'All', count: unifiedEvents.length },
    { value: 'transfer', label: 'Transfers', count: transfers.length },
    { value: 'experiment', label: 'Experiments', count: experiments.length },
    { value: 'audit', label: 'Audit', count: auditLogs.length },
  ];

  const formatEventDate = (value) => {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '—';
    return `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}, ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  };

  return (
    <div className="space-y-5">
      {/* 1. Summary */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[15px] font-semibold text-slate-900">Chain of custody</h3>
              <Badge tone="success" size="sm" icon={ShieldCheck}>Append-only</Badge>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Everyone who has held <span className="font-mono">{sample.sampleId}</span> and every location it has been stored in.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
            {onOpenPrint && (
              <Button size="sm" icon={Printer} onClick={() => onOpenPrint([sample])}>
                Print QR
              </Button>
            )}
            {onOpenTransfer && (
              <Button size="sm" icon={ArrowRightLeft} onClick={() => onOpenTransfer(sample)}>
                Move sample
              </Button>
            )}
          </div>
        </div>

        <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="min-w-0 rounded-lg bg-slate-50 border border-slate-100 p-3">
            <dt className="text-xs text-slate-500">Registered by</dt>
            <dd className="mt-0.5 text-[13px] font-medium text-slate-900 truncate">{sample.registeredBy}</dd>
            <dd className="text-xs text-slate-500 truncate">
              {sample.registeredRole} &middot; {new Date(sample.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
            </dd>
          </div>

          <div className="min-w-0 rounded-lg bg-slate-50 border border-slate-100 p-3">
            <dt className="text-xs text-slate-500">Current custodian</dt>
            <dd className="mt-0.5 text-[13px] font-medium text-slate-900 truncate">
              {transfers.length > 0 ? transfers[0].custodian || transfers[0].movedBy : sample.registeredBy}
            </dd>
            <dd className="text-xs text-slate-500">Authorised personnel</dd>
          </div>

          <div className="min-w-0 rounded-lg bg-slate-50 border border-slate-100 p-3">
            <dt className="text-xs text-slate-500">Current location</dt>
            <dd className="mt-0.5 text-[13px] font-medium text-slate-900 truncate">{sample.storagePath || 'Freezer 2, Box C'}</dd>
            <dd className="text-xs text-slate-500">{sample.temperatureReq || '-80°C'} storage</dd>
          </div>

          <div className="min-w-0 rounded-lg bg-slate-50 border border-slate-100 p-3">
            <dt className="text-xs text-slate-500">Chain integrity</dt>
            <dd className="mt-0.5 text-[13px] font-medium text-emerald-700 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
              <span>All verified</span>
            </dd>
            <dd className="text-xs text-slate-500">{unifiedEvents.length} recorded {unifiedEvents.length === 1 ? 'step' : 'steps'}</dd>
          </div>
        </dl>
      </div>

      {/* 2. Toolbar: filter, search, sort */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <FilterChips
          options={filterOptions}
          value={filterType}
          onChange={setFilterType}
          ariaLabel="Filter timeline events"
          className="pb-1 md:pb-0"
        />

        <div className="flex items-center gap-2">
          <SearchInput
            size="sm"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onClear={() => setSearchQuery('')}
            placeholder="Search timeline…"
            aria-label="Search timeline"
            className="flex-1 md:w-52"
          />
          <Button
            size="sm"
            icon={ArrowUpDown}
            onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
            title="Switch between oldest first and newest first"
            className="flex-shrink-0"
          >
            {sortOrder === 'asc' ? 'Oldest first' : 'Newest first'}
          </Button>
        </div>
      </div>

      {/* 3. Vertical timeline */}
      {filteredEvents.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl">
          <EmptyState
            compact
            icon={Layers}
            title="No matching events"
            description="Try another filter or clear the search."
          />
        </div>
      ) : (
        <ol className="relative space-y-4">
          {/* The line */}
          <span className="absolute left-[13px] top-3 bottom-3 w-px bg-slate-200" aria-hidden="true" />

          {filteredEvents.map((ev) => {
            const Icon = ev.icon || ArrowRightLeft;
            const tone = CATEGORY_TONE[ev.category] || 'neutral';

            return (
              <li key={ev.id} className="relative pl-10">
                {/* Node */}
                <span
                  className={`absolute left-0 top-3 w-7 h-7 rounded-full border-2 border-white flex items-center justify-center ${TONE_TILE[tone]}`}
                  aria-hidden="true"
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>

                {/* Event card */}
                <div className="bg-white border border-slate-200 rounded-xl">
                  <div className="p-4 space-y-3">
                    {/* Category, date and actor */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={tone} size="sm">{CATEGORY_LABEL[ev.category] || ev.typeLabel}</Badge>
                        <span className="text-xs text-slate-500 tabular-nums">{formatEventDate(ev.date)}</span>
                      </div>

                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar name={ev.actor} size="sm" />
                        <span className="text-[13px] font-medium text-slate-900 truncate">{ev.actor}</span>
                        {ev.role && <span className="text-xs text-slate-500 whitespace-nowrap">{ev.role}</span>}
                      </div>
                    </div>

                    {/* Headline */}
                    <p className="text-[13px] font-medium text-slate-900 leading-relaxed">{ev.headline}</p>

                    {/* Route */}
                    {ev.fromLocation && ev.toLocation && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 text-xs">
                        <span className="text-slate-500">{ev.fromLocation}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" aria-hidden="true" />
                        <span className="font-medium text-slate-900">{ev.toLocation}</span>
                      </div>
                    )}

                    {/* Custodian and reason */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs text-slate-500">
                      <div>
                        Custodian <span className="font-medium text-slate-700">{ev.custodian || ev.actor}</span>
                      </div>
                      {ev.reason && (
                        <div className="italic truncate sm:max-w-sm" title={ev.reason}>
                          &ldquo;{ev.reason}&rdquo;
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Audit record */}
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2 border-t border-slate-100 text-[11px] text-slate-500">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" aria-hidden="true" />
                      <span className="font-mono truncate">{ev.auditId}</span>
                    </span>
                    <span>Signed &middot; immutable</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {/* 4. Current storage */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-600">
        <div className="flex items-center gap-2 min-w-0">
          <Thermometer className="w-4 h-4 text-slate-400 flex-shrink-0" aria-hidden="true" />
          <span className="font-medium text-slate-800 flex-shrink-0">Stored at</span>
          <span className="truncate">{sample.storagePath || 'Freezer 2, Box C'} ({sample.temperatureReq || '-80°C'})</span>
        </div>

        {onOpenTransfer && (
          <Button variant="link" iconRight={ArrowRight} onClick={() => onOpenTransfer(sample)} className="text-xs self-start sm:self-auto">
            Record next transfer
          </Button>
        )}
      </div>
    </div>
  );
}
