import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  History,
  Download,
  RefreshCw,
  SlidersHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  Button,
  IconButton,
  Drawer,
  Field,
  Input,
  Select,
  SearchInput,
  Badge,
  RoleBadge,
  DataItem,
  Page,
  PageHeader,
  Toolbar,
  EmptyState,
  LoadingState,
  Spinner,
} from '../ui';
import { auditActionTone, formatDateTime } from '../../lib/statusStyles';

const ACTION_TYPES = [
  'CREATE_SAMPLE',
  'UPDATE_SAMPLE',
  'TRANSFER_SAMPLE',
  'DELETE_SAMPLE',
  'CREATE_NOTE',
  'UPDATE_ROLE',
];

// Fields shown explicitly in the details drawer; anything else is listed generically.
const KNOWN_FIELDS = new Set([
  '_id', 'action', 'performedBy', 'performedRole', 'entityType', 'entityId',
  'details', 'changes', 'timestamp', 'ipAddress', '__v',
]);

// CREATE_SAMPLE -> "Create sample"
const actionLabel = (action = '') => {
  const s = String(action).toLowerCase().replace(/_/g, ' ').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Unknown';
};

// "fieldName" / "field_name" -> "Field name"
const fieldLabel = (key = '') => {
  const s = String(key).replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : key;
};

const pad = (n) => String(n).padStart(2, '0');

/** Local calendar day, used to group rows. */
const dayKey = (value) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'unknown';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const dayLabel = (value) => {
  const key = dayKey(value);
  if (key === 'unknown') return 'Unknown date';
  const now = new Date();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (key === dayKey(now)) return 'Today';
  if (key === dayKey(yesterday)) return 'Yesterday';
  return new Date(value).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
};

const timeLabel = (value) => {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
};

/** Pull a before/after pair out of a changes object ({old,new}, {before,after} or {from,to}). */
const splitChanges = (changes) => {
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) return null;
  const pairs = [['old', 'new'], ['before', 'after'], ['from', 'to']];
  for (const [b, a] of pairs) {
    if (b in changes && a in changes) return { before: changes[b], after: changes[a] };
  }
  return null;
};

const formatValue = (v) => (typeof v === 'string' ? v : JSON.stringify(v, null, 2));

const PAGE_SIZE = 50;

/** Page numbers to show: 1 … 4 5 6 … 12. Gaps are strings so they can't be clicked. */
function pageWindow(current, pages) {
  const nums = [...new Set([1, pages, current - 1, current, current + 1])]
    .filter((n) => n >= 1 && n <= pages)
    .sort((a, b) => a - b);
  const out = [];
  nums.forEach((n, i) => {
    const prev = nums[i - 1];
    if (i > 0 && n - prev === 2) out.push(prev + 1);
    else if (i > 0 && n - prev > 2) out.push(`gap-${n}`);
    out.push(n);
  });
  return out;
}

function Pagination({ page, pages, total, limit, onChange, noun = 'entries' }) {
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  return (
    <nav
      aria-label="Pagination"
      className="px-4 py-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-slate-500"
    >
      <p className="tabular-nums">
        Showing <span className="font-medium text-slate-900">{from}–{to}</span> of{' '}
        <span className="font-medium text-slate-900">{total}</span> {noun}
      </p>
      {pages > 1 && (
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" icon={ChevronLeft} onClick={() => onChange(page - 1)} disabled={page <= 1}>
            Previous
          </Button>
          <ul className="hidden sm:flex items-center gap-0.5">
            {pageWindow(page, pages).map((item) =>
              typeof item === 'string' ? (
                <li key={item} aria-hidden="true" className="w-6 text-center text-slate-400">…</li>
              ) : (
                <li key={item}>
                  <button
                    type="button"
                    onClick={() => onChange(item)}
                    aria-current={item === page ? 'page' : undefined}
                    aria-label={`Page ${item}`}
                    className={`h-8 min-w-[2rem] px-2 rounded-lg text-xs tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70 ${
                      item === page
                        ? 'bg-slate-100 text-slate-900 font-semibold'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {item}
                  </button>
                </li>
              )
            )}
          </ul>
          <span className="sm:hidden px-1 tabular-nums">
            Page {page} of {pages}
          </span>
          <Button size="sm" variant="ghost" iconRight={ChevronRight} onClick={() => onChange(page + 1)} disabled={page >= pages}>
            Next
          </Button>
        </div>
      )}
    </nav>
  );
}

/** A local calendar day (YYYY-MM-DD from a date input) as ISO start / end instants, so the server filters by the viewer's day. */
const localDayBound = (value, edge) => {
  if (!value) return undefined;
  const d = new Date(`${value}T${edge === 'end' ? '23:59:59.999' : '00:00:00'}`);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
};

/** True while the viewport matches `query` (kept in sync on resize). */
function useMediaQuery(query) {
  const getMatch = () =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
  const [matches, setMatches] = useState(getMatch);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    if (mql.addEventListener) mql.addEventListener('change', onChange);
    else mql.addListener(onChange);
    return () => {
      if (mql.removeEventListener) mql.removeEventListener('change', onChange);
      else mql.removeListener(onChange);
    };
  }, [query]);
  return matches;
}

export default function AuditHistoryView() {
  const { permissions } = useAuth();
  // One server page: { items, total, page, limit, pages, actors }
  const [pageData, setPageData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearchValue] = useState('');
  const [actionFilter, setActionValue] = useState('');

  // Person and date filters (sent to the server)
  const [personFilter, setPersonValue] = useState('');
  const [dateFrom, setDateFromValue] = useState('');
  const [dateTo, setDateToValue] = useState('');

  // Any filter change goes back to page 1
  const withPageReset = (setter) => (value) => {
    setter(value);
    setPage(1);
  };
  const setSearch = withPageReset(setSearchValue);
  const setActionFilter = withPageReset(setActionValue);
  const setPersonFilter = withPageReset(setPersonValue);
  const setDateFrom = withPageReset(setDateFromValue);
  const setDateTo = withPageReset(setDateToValue);

  // Layout
  const isMd = useMediaQuery('(min-width: 768px)');
  const isLg = useMediaQuery('(min-width: 1024px)');
  const isXl = useMediaQuery('(min-width: 1280px)');
  const isWide = useMediaQuery('(min-width: 1440px)');
  const [railOpen, setRailOpen] = useState(
    () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(min-width: 1280px)').matches
  );
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [activeId, setActiveId] = useState(null);
  const requestRef = useRef(0);
  const listRef = useRef(null);

  useEffect(() => {
    fetchAuditLogs();
  }, [search, actionFilter, personFilter, dateFrom, dateTo, page]);

  const fetchAuditLogs = async () => {
    // Only the latest request may update the screen (typing, quick page clicks)
    const requestId = ++requestRef.current;
    try {
      setLoading(true);
      const params = { page, limit: PAGE_SIZE };
      if (search.trim()) params.search = search.trim();
      if (actionFilter) params.action = actionFilter;
      if (personFilter) params.actor = personFilter;
      const from = localDayBound(dateFrom, 'start');
      const to = localDayBound(dateTo, 'end');
      if (from) params.from = from;
      if (to) params.to = to;

      const data = await api.getAuditPage(params);
      if (requestId !== requestRef.current) return;
      setPageData(data);
      // The server clamps a page past the end
      if (data.page && data.page !== page) setPage(data.page);
    } catch (err) {
      if (requestId === requestRef.current) console.error(err);
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  };

  const handleExportCSV = () => {
    window.open(api.exportAuditLogs('csv'), '_blank');
  };

  const logs = pageData?.items || [];
  const total = pageData?.total || 0;

  // Everyone who has ever appeared in the log (from the server), plus the current choice
  const people = useMemo(() => {
    const set = new Set((pageData?.actors || []).filter(Boolean));
    if (personFilter) set.add(personFilter);
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [pageData, personFilter]);

  // Day grouping applies within the current page
  const groups = useMemo(() => {
    const map = new Map();
    logs.forEach((log) => {
      const key = dayKey(log.timestamp);
      if (!map.has(key)) map.set(key, { key, label: dayLabel(log.timestamp), items: [] });
      map.get(key).items.push(log);
    });
    return [...map.values()];
  }, [logs]);

  const goToPage = (next) => {
    const pages = pageData?.pages || 1;
    const target = Math.min(Math.max(1, next), pages);
    if (target === page) return;
    setActiveId(null);
    setPage(target);
    // Bring the top of the list back into view (just below the 64px top bar)
    const el = listRef.current;
    if (el) {
      const top = el.getBoundingClientRect().top;
      if (top < 64) window.scrollTo({ top: window.scrollY + top - 80 });
    }
  };

  const activeFilterCount = [search.trim(), actionFilter, personFilter, dateFrom, dateTo].filter(Boolean).length;
  const clearFilters = () => {
    setSearchValue('');
    setActionValue('');
    setPersonValue('');
    setDateFromValue('');
    setDateToValue('');
    setPage(1);
  };

  // Details drawer (Previous / Next step through the current page)
  const activeIndex = logs.findIndex((l) => l._id === activeId);
  const activeLog = activeIndex >= 0 ? logs[activeIndex] : null;
  const closeDetails = () => setActiveId(null);
  const stepDetails = (delta) => {
    const next = logs[activeIndex + delta];
    if (next) setActiveId(next._id);
  };

  // Table when there's room for the columns; a stacked list otherwise.
  const tableMode = isMd && !(isLg && !isXl && railOpen);
  const showRecord = isXl && (!railOpen || isWide);
  const columnCount = showRecord ? 5 : 4;
  const initialLoading = loading && pageData === null;

  const renderFilterFields = (className) => (
    <div className={className}>
      <Field label="Action">
        <Select size="sm" value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}>
          <option value="">All actions</option>
          {ACTION_TYPES.map((a) => (
            <option key={a} value={a}>
              {actionLabel(a)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Person">
        <Select size="sm" value={personFilter} onChange={(e) => setPersonFilter(e.target.value)}>
          <option value="">Everyone</option>
          {people.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="From">
        <Input size="sm" type="date" value={dateFrom} max={dateTo || undefined} onChange={(e) => setDateFrom(e.target.value)} />
      </Field>
      <Field label="To">
        <Input size="sm" type="date" value={dateTo} min={dateFrom || undefined} onChange={(e) => setDateTo(e.target.value)} />
      </Field>
    </div>
  );

  const rowKeyDown = (log) => (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setActiveId(log._id);
    }
  };

  const renderTable = () => (
    <table className="w-full table-fixed border-separate border-spacing-0 text-[13px]">
      <thead>
        <tr className="text-left text-xs font-medium text-slate-500">
          <th scope="col" className="sticky top-16 z-20 h-9 w-20 bg-white border-b border-slate-200 px-4 font-medium">Time</th>
          <th scope="col" className="sticky top-16 z-20 h-9 w-[200px] bg-white border-b border-slate-200 px-3 font-medium">Person</th>
          <th scope="col" className="sticky top-16 z-20 h-9 w-[160px] bg-white border-b border-slate-200 px-3 font-medium">Action</th>
          {showRecord && (
            <th scope="col" className="sticky top-16 z-20 h-9 w-[140px] bg-white border-b border-slate-200 px-3 font-medium">Record</th>
          )}
          <th scope="col" className="sticky top-16 z-20 h-9 bg-white border-b border-slate-200 pl-3 pr-4 font-medium">Summary</th>
        </tr>
      </thead>
      {groups.map((group) => (
        <tbody key={group.key}>
          <tr>
            <th
              scope="colgroup"
              colSpan={columnCount}
              className="sticky top-[100px] z-10 bg-slate-50 border-b border-slate-100 px-4 py-1.5 text-left text-xs font-medium text-slate-500"
            >
              {group.label}
              <span className="ml-2 tabular-nums text-slate-400">{group.items.length}</span>
            </th>
          </tr>
          {group.items.map((log) => {
            const isActive = log._id === activeId;
            return (
              <tr
                key={log._id}
                tabIndex={0}
                onClick={() => setActiveId(log._id)}
                onKeyDown={rowKeyDown(log)}
                aria-label={`${actionLabel(log.action)} by ${log.performedBy || 'unknown'}, ${formatDateTime(log.timestamp)}. Open details`}
                className={`cursor-pointer transition-colors [&>td]:border-b [&>td]:border-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-slate-400 ${
                  isActive ? 'bg-slate-100' : 'hover:bg-slate-50'
                }`}
              >
                <td className="px-4 py-2 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                  <time dateTime={log.timestamp}>{timeLabel(log.timestamp)}</time>
                </td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="truncate text-slate-900">{log.performedBy || '—'}</span>
                    {log.performedRole && <RoleBadge role={log.performedRole} size="sm" className="flex-shrink-0" />}
                  </div>
                </td>
                <td className="px-3 py-2 overflow-hidden">
                  <Badge tone={auditActionTone(log.action)} size="sm" title={log.action}>
                    {actionLabel(log.action)}
                  </Badge>
                </td>
                {showRecord && (
                  <td className="px-3 py-2 font-mono text-xs text-slate-600 truncate" title={log.entityId || undefined}>
                    {log.entityId || '—'}
                  </td>
                )}
                <td className="pl-3 pr-4 py-2 text-slate-700 truncate" title={log.details || undefined}>
                  {log.details || '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      ))}
    </table>
  );

  const renderStacked = () => (
    <div>
      {groups.map((group) => (
        <section key={group.key} aria-label={group.label}>
          <h3 className="sticky top-16 z-10 bg-slate-50 border-b border-slate-100 px-4 py-1.5 text-xs font-medium text-slate-500">
            {group.label}
            <span className="ml-2 tabular-nums text-slate-400">{group.items.length}</span>
          </h3>
          <ul className="divide-y divide-slate-100 border-b border-slate-100">
            {group.items.map((log) => (
              <li key={log._id}>
                <button
                  type="button"
                  onClick={() => setActiveId(log._id)}
                  className={`w-full text-left flex items-start gap-3 px-4 py-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-400/70 ${
                    log._id === activeId ? 'bg-slate-100' : 'hover:bg-slate-50'
                  }`}
                >
                  <time dateTime={log.timestamp} className="w-11 flex-shrink-0 pt-0.5 text-xs text-slate-500 tabular-nums">
                    {timeLabel(log.timestamp)}
                  </time>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <Badge tone={auditActionTone(log.action)} size="sm" title={log.action} className="flex-shrink-0">
                        {actionLabel(log.action)}
                      </Badge>
                      <span className="truncate text-[13px] text-slate-900">{log.performedBy || '—'}</span>
                    </span>
                    {(log.details || log.entityId) && (
                      <span className="mt-1 block truncate text-xs text-slate-500">
                        {log.entityId && <span className="font-mono">{log.entityId}</span>}
                        {log.entityId && log.details && ' · '}
                        {log.details}
                      </span>
                    )}
                  </span>
                  <ChevronRight className="w-4 h-4 mt-0.5 text-slate-400 flex-shrink-0" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );

  const renderChanges = (log) => {
    if (!log.changes) {
      return <p className="text-[13px] text-slate-500">No field changes were recorded for this entry.</p>;
    }
    const pair = splitChanges(log.changes);
    if (!pair) {
      return (
        <pre className="p-3 bg-slate-50 border border-slate-100 rounded-lg font-mono text-xs text-slate-600 overflow-x-auto whitespace-pre">
          {JSON.stringify(log.changes, null, 2)}
        </pre>
      );
    }
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[
          ['Before', pair.before],
          ['After', pair.after],
        ].map(([label, value]) => (
          <div key={label} className="min-w-0">
            <p className="text-xs text-slate-500 mb-1.5">{label}</p>
            <pre className="p-3 bg-slate-50 border border-slate-200 rounded-lg font-mono text-xs text-slate-700 overflow-x-auto whitespace-pre-wrap break-words">
              {formatValue(value)}
            </pre>
          </div>
        ))}
      </div>
    );
  };

  const extraFields = activeLog
    ? Object.entries(activeLog).filter(
        ([k, v]) => !KNOWN_FIELDS.has(k) && v !== null && v !== undefined && v !== '' && typeof v !== 'object'
      )
    : [];

  return (
    <Page>
      <PageHeader
        title="Audit history"
        count={total}
        description="An append-only record of every action taken in LabLedger."
        actions={
          <>
            <Button icon={RefreshCw} onClick={fetchAuditLogs}>
              Refresh
            </Button>
            {permissions.canExportReports && (
              <Button variant="secondary" icon={Download} onClick={handleExportCSV}>
                Export CSV
              </Button>
            )}
          </>
        }
      />

      {!isLg && (
        <Toolbar>
          <div className="flex items-center gap-2 w-full">
            <SearchInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search details, e.g. Ravi, 0005"
              aria-label="Search audit entries"
              className="flex-1 min-w-0"
            />
            <Button
              icon={SlidersHorizontal}
              onClick={() => setFiltersOpen((o) => !o)}
              aria-expanded={filtersOpen}
              aria-controls="audit-filters"
              className="flex-shrink-0"
            >
              Filters
              {activeFilterCount > 0 && (
                <span className="ml-0.5 px-1.5 rounded bg-slate-100 text-xs text-slate-600 tabular-nums">{activeFilterCount}</span>
              )}
            </Button>
          </div>
          {filtersOpen && (
            <div id="audit-filters" className="w-full space-y-3 pt-1">
              {renderFilterFields('grid grid-cols-2 gap-3')}
              {activeFilterCount > 0 && (
                <Button variant="link" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              )}
            </div>
          )}
        </Toolbar>
      )}

      <div className="lg:flex lg:items-start lg:gap-6">
        {isLg && railOpen && (
          <aside aria-label="Filters" className="w-60 flex-shrink-0 sticky top-[88px] space-y-4">
            <div className="flex items-center justify-between h-8">
              <h2 className="text-[13px] font-semibold text-slate-900">Filters</h2>
              <IconButton icon={PanelLeftClose} label="Hide filters" onClick={() => setRailOpen(false)} />
            </div>
            <SearchInput
              size="sm"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search details"
              aria-label="Search audit entries"
            />
            {renderFilterFields('space-y-3')}
            {activeFilterCount > 0 && (
              <Button variant="link" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </aside>
        )}

        <div
          ref={listRef}
          aria-busy={loading || undefined}
          className="flex-1 min-w-0 bg-white border border-slate-200 rounded-xl [clip-path:inset(0_round_0.75rem)]"
        >
          <div className="flex items-center gap-3 px-4 py-2.5 border-b border-slate-100">
            {isLg && !railOpen && (
              <Button size="sm" icon={PanelLeftOpen} onClick={() => setRailOpen(true)}>
                Filters
                {activeFilterCount > 0 && (
                  <span className="ml-0.5 px-1.5 rounded bg-slate-100 text-xs text-slate-600 tabular-nums">{activeFilterCount}</span>
                )}
              </Button>
            )}
            <p className="text-xs text-slate-500 tabular-nums">
              {total} {total === 1 ? 'entry' : 'entries'}
              {activeFilterCount > 0 ? ' match these filters' : ''}
            </p>
            {loading && !initialLoading && <Spinner size="xs" label="Updating" className="text-slate-400" />}
            {isLg && !railOpen && activeFilterCount > 0 && (
              <Button variant="link" size="sm" onClick={clearFilters} className="ml-auto">
                Clear filters
              </Button>
            )}
          </div>

          {initialLoading ? (
            <LoadingState label="Loading audit history…" />
          ) : total === 0 && activeFilterCount === 0 ? (
            <EmptyState
              icon={History}
              title="No audit entries"
              description="Actions taken across the system are recorded here permanently."
              action={
                activeFilterCount > 0 && (
                  <Button size="sm" onClick={clearFilters}>
                    Clear filters
                  </Button>
                )
              }
            />
          ) : logs.length === 0 ? (
            <EmptyState
              icon={History}
              title="No entries match these filters"
              description="Widen the date range or choose a different person."
              action={
                <Button size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <>
              {tableMode ? renderTable() : renderStacked()}
              <Pagination
                page={pageData?.page || page}
                pages={pageData?.pages || 1}
                total={total}
                limit={pageData?.limit || PAGE_SIZE}
                onChange={goToPage}
              />
            </>
          )}
        </div>
      </div>

      <Drawer
        open={Boolean(activeLog)}
        onClose={closeDetails}
        title={activeLog ? actionLabel(activeLog.action) : ''}
        description={activeLog ? `${activeLog.performedBy || 'Unknown'} · ${formatDateTime(activeLog.timestamp)}` : undefined}
        headerActions={
          activeLog && (
            <>
              <IconButton icon={ChevronUp} label="Previous entry" onClick={() => stepDetails(-1)} disabled={activeIndex <= 0} />
              <IconButton
                icon={ChevronDown}
                label="Next entry"
                onClick={() => stepDetails(1)}
                disabled={activeIndex >= logs.length - 1}
              />
            </>
          )
        }
        size="lg"
      >
        {activeLog && (
          <div className="space-y-8">
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
              <DataItem label="Time">
                <time dateTime={activeLog.timestamp} className="tabular-nums">{formatDateTime(activeLog.timestamp)}</time>
              </DataItem>
              <DataItem label="Person">
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  <span>{activeLog.performedBy || '—'}</span>
                  {activeLog.performedRole && <RoleBadge role={activeLog.performedRole} size="sm" />}
                </span>
              </DataItem>
              <DataItem label="Action">
                <span className="inline-flex flex-wrap items-center gap-2">
                  <Badge tone={auditActionTone(activeLog.action)} size="sm">
                    {actionLabel(activeLog.action)}
                  </Badge>
                  <span className="font-mono text-xs font-normal text-slate-500 break-all">{activeLog.action}</span>
                </span>
              </DataItem>
              <DataItem label="Record type">{activeLog.entityType || '—'}</DataItem>
              <DataItem label="Record" mono>
                <span className="text-xs">{activeLog.entityId || '—'}</span>
              </DataItem>
              <DataItem label="IP address" mono>
                <span className="text-xs">{activeLog.ipAddress || '—'}</span>
              </DataItem>
              <DataItem label="Entry ID" mono>
                <span className="text-xs break-all">{activeLog._id || '—'}</span>
              </DataItem>
              {extraFields.map(([k, v]) => (
                <DataItem key={k} label={fieldLabel(k)}>
                  {String(v)}
                </DataItem>
              ))}
            </dl>

            <section>
              <h3 className="text-xs font-medium text-slate-500 mb-2">Summary</h3>
              <p className="text-[13px] text-slate-700 leading-relaxed break-words">
                {activeLog.details || 'No summary recorded.'}
              </p>
            </section>

            <section>
              <h3 className="text-xs font-medium text-slate-500 mb-2">Changes</h3>
              {renderChanges(activeLog)}
            </section>
          </div>
        )}
      </Drawer>
    </Page>
  );
}
