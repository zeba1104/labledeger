import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  FlaskConical,
  Plus,
  QrCode,
  Printer,
  Trash2,
  Edit3,
  Eye,
  ArrowRightLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  ArrowUp,
  ArrowDown,
  LayoutGrid,
  Table2,
  GripVertical,
  RotateCcw,
  RefreshCw,
  AlertCircle,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  Button,
  IconButton,
  Select,
  SearchInput,
  Badge,
  StatusBadge,
  ExpiryBadge,
  Dot,
  Page,
  PageHeader,
  Toolbar,
  EmptyState,
  Alert,
  SegmentedControl,
  FilterChips,
  Skeleton,
  Spinner,
  useToast,
  useConfirm,
} from '../ui';
import {
  SAMPLE_STATUSES,
  sampleStatusTone,
  sampleTypeTone,
  getExpiryInfo,
  formatDate,
  TONE_BAR,
} from '../../lib/statusStyles';

// Sample types offered in the type filter ('' = all types)
const SAMPLE_TYPES = ['Blood', 'DNA', 'RNA', 'Serum', 'Enzyme', 'Cell Culture', 'Saliva', 'Proteins'];

const VIEW_OPTIONS = [
  { value: 'table', label: 'Table', icon: Table2 },
  { value: 'board', label: 'Status board', icon: LayoutGrid },
];

const DENSITY_OPTIONS = [
  { value: 'comfortable', label: 'Comfortable' },
  { value: 'compact', label: 'Compact' },
];

const DENSITY_KEY = 'labledger_registry_density';

function readDensity() {
  try {
    return window.localStorage.getItem(DENSITY_KEY) === 'compact' ? 'compact' : 'comfortable';
  } catch {
    return 'comfortable';
  }
}

const PAGE_SIZE = 25;

/* ---------------- Saved views ----------------
   Values match the server's `view` parameter and the keys of `viewCounts`. */
const SAVED_VIEWS = [
  { value: 'all', label: 'All' },
  { value: 'expiring', label: 'Expiring soon' },
  { value: 'in_transit', label: 'In transit' },
  { value: 'mine', label: 'Registered by me' },
];

function matchesSavedView(view, sample, userName) {
  switch (view) {
    case 'expiring': {
      const info = getExpiryInfo(sample.expiryDate);
      return Boolean(info && (info.isExpired || info.isExpiringSoon));
    }
    case 'in_transit':
      return sample.status === 'In Transit';
    case 'mine':
      return Boolean(userName) && sample.registeredBy === userName;
    default:
      return true;
  }
}

/* ---------------- Sorting ----------------
   The table is sorted by the server (sort / order). These sorters keep the status board and
   the full "Print labels" list in the same order as the table. */
const STATUS_ORDER = Object.fromEntries(SAMPLE_STATUSES.map((s, i) => [s, i]));
const toTime = (value) => {
  const t = new Date(value).getTime();
  return Number.isNaN(t) ? 0 : t;
};

const SORTERS = {
  id: (a, b) => String(a.sampleId || '').localeCompare(String(b.sampleId || ''), undefined, { numeric: true, sensitivity: 'base' }),
  name: (a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { sensitivity: 'base' }),
  status: (a, b) => (STATUS_ORDER[a.status] ?? 99) - (STATUS_ORDER[b.status] ?? 99),
  registered: (a, b) => toTime(a.createdAt) - toTime(b.createdAt),
};

// First click on a column sorts in its natural direction (newest first for dates)
const DEFAULT_DIR = { id: 'asc', name: 'asc', status: 'asc', registered: 'desc' };

const JOURNEY_STEPS = ['Registered', 'Stored', 'In use / transit', 'Closed'];

function getSampleStage(sample) {
  switch (sample.status) {
    case 'Stored':
      return { step: 2, pct: 50, label: 'Stored' };
    case 'In Transit':
      return { step: 3, pct: 75, label: 'In transit' };
    case 'Quarantined':
      return { step: 3, pct: 75, label: 'Quarantined' };
    case 'Depleted':
    case 'Disposed':
      return { step: 4, pct: 100, label: sample.status };
    default:
      return { step: 1, pct: 25, label: 'Registered' };
  }
}

function QrThumb({ sample, className = 'w-8 h-8' }) {
  return (
    <div className={`${className} rounded-md border border-slate-200 bg-white p-0.5 flex-shrink-0`}>
      {sample.qrCodeData ? (
        <img src={sample.qrCodeData} alt={`QR code for ${sample.sampleId}`} className="w-full h-full object-contain" />
      ) : (
        <QrCode className="w-full h-full text-slate-300" aria-hidden="true" />
      )}
    </div>
  );
}

const slotLabel = (sample) =>
  sample.storageLocation?.position ? `Slot ${sample.storageLocation.position}` : 'Unassigned';

const CHECKBOX_CLS =
  'h-4 w-4 rounded border-slate-300 cursor-pointer accent-[rgb(var(--c-brand-600))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70';

// Sticky header cells sit just under the 64px top bar. `border-separate` on the table keeps
// the header's bottom hairline attached while it sticks.
const TH = 'sticky top-16 z-10 bg-slate-50 border-b border-slate-200 py-2.5 px-3 text-left text-xs font-medium text-slate-500';

// Responsive columns: everything fits the content width without a horizontal scrollbar
//   md+    : select, ID, sample, status, actions
//   xl+    : + storage, registered
//   1360px+: + amount
const COL = {
  amount: 'hidden min-[1360px]:table-cell',
  storage: 'hidden xl:table-cell',
  registered: 'hidden xl:table-cell',
};

function SortHeader({ label, sortKey, sort, onSort, className = '' }) {
  const active = sort.key === sortKey;
  const ariaSort = active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none';
  const Icon = active ? (sort.dir === 'asc' ? ArrowUp : ArrowDown) : ChevronsUpDown;
  return (
    <th scope="col" aria-sort={ariaSort} className={`${TH} ${className}`}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`group -mx-1 inline-flex items-center gap-1 rounded px-1 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70 ${
          active ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'
        }`}
      >
        {label}
        <Icon
          className={`w-3.5 h-3.5 ${active ? 'text-slate-500' : 'text-slate-300 group-hover:text-slate-400'}`}
          aria-hidden="true"
        />
      </button>
    </th>
  );
}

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

function Pagination({ page, pages, total, limit, onChange, noun = 'samples' }) {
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

export default function SamplesList({
  onOpenNewSample,
  onOpenSampleDetails,
  onOpenEditSample,
  onOpenPrintSheet,
  onOpenTransferModal,
  globalSearch
}) {
  const { permissions, user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  // Table: one server page ({ items, total, page, limit, pages, viewCounts }).
  // Status board: every matching sample from the unpaged list, because a board needs every card.
  const [pageData, setPageData] = useState(null);
  const [samples, setSamples] = useState([]);
  const [loadedMode, setLoadedMode] = useState(null); // which view ('table' | 'board') the data on screen was loaded for
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(globalSearch || '');
  const [selectedType, setSelectedType] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [savedView, setSavedView] = useState('all');
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'board'
  const [density, setDensity] = useState(readDensity); // 'comfortable' | 'compact'
  const [sort, setSort] = useState({ key: 'registered', dir: 'desc' });
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [printBusy, setPrintBusy] = useState(false);
  const [expandedRowId, setExpandedRowId] = useState(null);
  const [draggedSampleId, setDraggedSampleId] = useState(null);
  const [dragOverColumn, setDragOverColumn] = useState(null);
  const requestRef = useRef(0);
  const listRef = useRef(null);

  // Changing a filter, view or sort goes back to page 1
  const changeSearch = (value) => {
    setSearch(value);
    setPage(1);
  };
  const changeType = (value) => {
    setSelectedType(value);
    setPage(1);
  };
  const changeStatus = (value) => {
    setSelectedStatus(value);
    setPage(1);
  };
  const changeSavedView = (value) => {
    setSavedView(value);
    setPage(1);
  };

  useEffect(() => {
    if (globalSearch !== undefined && globalSearch !== search) {
      changeSearch(globalSearch);
    }
  }, [globalSearch]);

  // The board loads every matching sample and applies view and sort on screen,
  // so only search, type and status trigger a board reload.
  const fetchKey =
    viewMode === 'board'
      ? JSON.stringify(['board', search, selectedType, selectedStatus])
      : JSON.stringify(['table', search, selectedType, selectedStatus, savedView, sort.key, sort.dir, page]);

  useEffect(() => {
    fetchSamples();
  }, [fetchKey]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DENSITY_KEY, density);
    } catch {
      /* storage unavailable: keep the choice for this visit only */
    }
  }, [density]);

  const baseParams = () => {
    const params = {};
    if (search.trim()) params.search = search.trim();
    if (selectedType) params.type = selectedType;
    if (selectedStatus) params.status = selectedStatus;
    return params;
  };

  const fetchSamples = async () => {
    // Only the latest request may update the screen (typing, quick page clicks)
    const requestId = ++requestRef.current;
    const mode = viewMode;
    try {
      setLoading(true);
      if (mode === 'board') {
        const data = await api.getSamples(baseParams());
        if (requestId !== requestRef.current) return;
        setSamples(data);
      } else {
        const data = await api.getSamplesPage({
          ...baseParams(),
          view: savedView,
          sort: sort.key,
          order: sort.dir,
          page,
          limit: PAGE_SIZE,
        });
        if (requestId !== requestRef.current) return;
        setPageData(data);
        // The server clamps a page past the end (e.g. after deleting the last row on the last page)
        if (data.page && data.page !== page) setPage(data.page);
      }
      setLoadedMode(mode);
      setError('');
    } catch (err) {
      if (requestId !== requestRef.current) return;
      setError(err.message || 'Failed to retrieve specimen registry.');
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  };

  const userName = user?.name;
  const isBoard = viewMode === 'board';
  const showSkeleton = loading && loadedMode !== viewMode;

  // Chip counts: the server's viewCounts for the table (search, status and type applied, view not
  // applied); counted on screen for the board, which has every matching sample loaded.
  const savedViewOptions = useMemo(
    () =>
      SAVED_VIEWS.map((v) => ({
        ...v,
        count: isBoard
          ? samples.filter((s) => matchesSavedView(v.value, s, userName)).length
          : pageData?.viewCounts?.[v.value],
      })),
    [isBoard, samples, pageData, userName]
  );

  // The rows on screen, in on-screen order. Also handed to the details panel for Previous / Next.
  // Table: the current server page, already sorted. Board: every matching sample, sorted here.
  const visibleSamples = useMemo(() => {
    if (!isBoard) return loadedMode === 'table' ? pageData?.items || [] : [];
    if (loadedMode !== 'board') return [];
    const sorter = SORTERS[sort.key] || SORTERS.registered;
    const dir = sort.dir === 'asc' ? 1 : -1;
    return samples
      .filter((s) => matchesSavedView(savedView, s, userName))
      .sort((a, b) => sorter(a, b) * dir);
  }, [isBoard, loadedMode, pageData, samples, savedView, userName, sort]);

  const totalCount = isBoard ? visibleSamples.length : pageData?.total ?? 0;

  // Drop selections that are no longer on screen (filters changed, sample deleted)
  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const onScreen = new Set(visibleSamples.map((s) => s._id));
      const next = new Set([...prev].filter((id) => onScreen.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [visibleSamples]);

  const selectedSamples = useMemo(
    () => visibleSamples.filter((s) => selectedIds.has(s._id)),
    [visibleSamples, selectedIds]
  );
  const selectedCount = selectedSamples.length;
  const allSelected = visibleSamples.length > 0 && selectedCount === visibleSamples.length;
  const someSelected = selectedCount > 0 && !allSelected;

  const openSample = (sample) => onOpenSampleDetails(sample, { list: visibleSamples });

  const toggleSelected = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? new Set() : new Set(visibleSamples.map((s) => s._id)));
  };

  const clearSelection = () => setSelectedIds(new Set());

  const goToPage = (next) => {
    const pages = pageData?.pages || 1;
    const target = Math.min(Math.max(1, next), pages);
    if (target === page) return;
    clearSelection();
    setExpandedRowId(null);
    setPage(target);
    // Bring the top of the list back into view (just below the 64px top bar)
    const el = listRef.current;
    if (el) {
      const top = el.getBoundingClientRect().top;
      if (top < 64) window.scrollTo({ top: window.scrollY + top - 80 });
    }
  };

  const handleSort = (key) => {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: DEFAULT_DIR[key] || 'asc' }
    );
    setPage(1);
  };

  // "Print labels" in the header prints every matching sample, not only the current page
  const handlePrintAll = async () => {
    if (isBoard) {
      onOpenPrintSheet(visibleSamples);
      return;
    }
    setPrintBusy(true);
    try {
      const all = await api.getSamples(baseParams());
      const sorter = SORTERS[sort.key] || SORTERS.registered;
      const dir = sort.dir === 'asc' ? 1 : -1;
      onOpenPrintSheet(all.filter((s) => matchesSavedView(savedView, s, userName)).sort((a, b) => sorter(a, b) * dir));
    } catch (err) {
      toast.error('Could not load labels', err.message || 'Please try again.');
    } finally {
      setPrintBusy(false);
    }
  };

  const handleDelete = async (sample, e) => {
    e.stopPropagation();
    if (!permissions.canDeleteSample) {
      toast.error('Access denied', 'Only the lab owner / PI (Admin) can delete registered samples.');
      return;
    }

    const ok = await confirm({
      title: `Delete ${sample.sampleId}?`,
      description: `${sample.sampleId} (${sample.name}) will be permanently deleted. The deletion is recorded in the audit log and can't be undone.`,
      confirmLabel: 'Delete sample',
      tone: 'danger',
    });
    if (!ok) return;

    try {
      await api.deleteSample(sample._id);
      toast.success('Sample deleted', `${sample.sampleId} was removed from the registry.`);
      fetchSamples();
    } catch (err) {
      toast.error('Delete failed', err.message || 'Please try again.');
    }
  };

  // Single status change from the status board (drag, or the selector on a card)
  const handleStatusUpdate = async (sampleId, newStatus) => {
    if (!permissions.canEditSample) return;
    const prevSamples = samples;
    const target = samples.find(s => s._id === sampleId);
    if (!target || target.status === newStatus) return;

    setSamples(curr => curr.map(s => (s._id === sampleId ? { ...s, status: newStatus } : s)));
    try {
      await api.updateSample(sampleId, { status: newStatus });
      toast.success('Status updated', `${target.sampleId} is now ${newStatus}.`);
    } catch (err) {
      setSamples(prevSamples);
      toast.error('Could not update status', err.message || 'Unknown error');
    }
  };

  // One request for the whole selection, one toast from the server's counts
  const handleBulkStatus = async (newStatus) => {
    if (!permissions.canEditSample || !newStatus || selectedSamples.length === 0) return;
    const ids = selectedSamples.map((s) => s._id);
    const noun = (n) => `sample${n === 1 ? '' : 's'}`;
    setBulkBusy(true);
    try {
      const { updated = 0, unchanged = 0, notFound = [] } = await api.bulkUpdateSampleStatus(ids, newStatus);
      const parts = [`${updated} ${noun(updated)} set to ${newStatus}.`];
      if (unchanged > 0) parts.push(`${unchanged} already ${unchanged === 1 ? 'was' : 'were'} ${newStatus}.`);
      if (notFound.length > 0) {
        parts.push(`${notFound.length} could not be found and may have been deleted.`);
        toast.error('Some samples were not updated', parts.join(' '));
      } else {
        toast.success('Status updated', parts.join(' '));
      }
    } catch (err) {
      toast.error('Could not update status', err.message || 'No samples were changed. Please try again.');
    } finally {
      setBulkBusy(false);
    }
    fetchSamples();
  };

  const handleDropOnColumn = async (e, targetStatus) => {
    e.preventDefault();
    setDragOverColumn(null);
    if (!draggedSampleId) return;
    const id = draggedSampleId;
    setDraggedSampleId(null);
    await handleStatusUpdate(id, targetStatus);
  };

  const resetFilters = () => {
    setSearch('');
    setSelectedType('');
    setSelectedStatus('');
    setSavedView('all');
    setPage(1);
  };

  const hasActiveFilters = Boolean(search || selectedType || selectedStatus || savedView !== 'all');
  const isCompact = density === 'compact';
  const cellY = isCompact ? 'py-1.5' : 'py-2.5';
  const TD = `px-3 ${cellY} border-b border-slate-100`;
  const showBulkBar = viewMode === 'table' && selectedCount > 0;

  const renderTableActions = (sample) => (
    <div className="inline-flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
      {permissions.canCreateTransfer && (
        <IconButton icon={ArrowRightLeft} label={`Transfer ${sample.sampleId}`} size="xs" onClick={() => onOpenTransferModal(sample)} />
      )}
      {permissions.canEditSample && (
        <IconButton icon={Edit3} label={`Edit ${sample.sampleId}`} size="xs" onClick={() => onOpenEditSample(sample)} />
      )}
      {permissions.canDeleteSample && (
        <IconButton
          icon={Trash2}
          label={`Delete ${sample.sampleId}`}
          size="xs"
          variant="danger-ghost"
          onClick={(e) => handleDelete(sample, e)}
        />
      )}
      <IconButton icon={Eye} label={`View ${sample.sampleId}`} size="xs" onClick={() => openSample(sample)} />
    </div>
  );

  const renderRowCheckbox = (sample) => (
    <input
      type="checkbox"
      className={CHECKBOX_CLS}
      checked={selectedIds.has(sample._id)}
      onChange={() => toggleSelected(sample._id)}
      onClick={(e) => e.stopPropagation()}
      aria-label={`Select ${sample.sampleId}`}
    />
  );

  return (
    <Page>
      <PageHeader
        title="Sample registry"
        count={totalCount}
        description="Sample IDs, QR labels and storage locations."
        actions={
          <>
            <SegmentedControl ariaLabel="View" options={VIEW_OPTIONS} value={viewMode} onChange={setViewMode} />
            <Button icon={Printer} onClick={handlePrintAll} loading={printBusy} disabled={totalCount === 0}>
              Print labels
            </Button>
            {permissions.canRegisterSample && (
              <Button variant="primary" icon={Plus} onClick={onOpenNewSample}>
                New sample
              </Button>
            )}
          </>
        }
      />

      {/* Filters */}
      <Toolbar>
        <SearchInput
          value={search}
          onChange={(e) => changeSearch(e.target.value)}
          placeholder="Search by ID, name, donor or freezer…"
          aria-label="Search samples"
          className="flex-1 min-w-0"
        />
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5">
          <div className="sm:w-44">
            <Select value={selectedStatus} onChange={(e) => changeStatus(e.target.value)} aria-label="Filter by status">
              <option value="">All statuses</option>
              {SAMPLE_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </div>
          <div className="sm:w-44">
            <Select value={selectedType} onChange={(e) => changeType(e.target.value)} aria-label="Filter by sample type">
              <option value="">All types</option>
              {SAMPLE_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </Select>
          </div>
          {hasActiveFilters && (
            <Button variant="ghost" icon={RotateCcw} onClick={resetFilters}>
              Reset
            </Button>
          )}
          <Button icon={RefreshCw} onClick={fetchSamples} className={hasActiveFilters ? '' : 'col-span-2 sm:col-span-1'}>
            Refresh
          </Button>
        </div>
      </Toolbar>

      {error && (
        <Alert tone="danger" icon={AlertCircle} title="Could not load samples">
          {error}
        </Alert>
      )}

      {/* Table / status board. No overflow clipping here, so the table header can stick to the viewport. */}
      <div ref={listRef} className="bg-white border border-slate-200 rounded-xl" aria-busy={loading || undefined}>
        {/* Saved views + density */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-b border-slate-100">
          <FilterChips
            ariaLabel="Saved views"
            options={savedViewOptions}
            value={savedView}
            onChange={changeSavedView}
            className="min-w-0 pb-0.5 sm:pb-0"
          />
          {loading && !showSkeleton && (
            <Spinner size="xs" label="Updating" className="hidden sm:block flex-shrink-0 text-slate-400 sm:ml-auto" />
          )}
          {viewMode === 'table' && (
            <div className="hidden md:block flex-shrink-0">
              <SegmentedControl
                ariaLabel="Row density"
                size="sm"
                options={DENSITY_OPTIONS}
                value={density}
                onChange={setDensity}
              />
            </div>
          )}
        </div>

        {showSkeleton ? (
          <div className="p-4 sm:p-5 space-y-2.5" role="status" aria-label="Loading samples">
            {[1, 2, 3, 4, 5].map((n) => (
              <Skeleton key={n} className="h-12" />
            ))}
          </div>
        ) : visibleSamples.length === 0 ? (
          <EmptyState
            icon={FlaskConical}
            title={hasActiveFilters ? 'No matching samples' : 'No samples yet'}
            description={
              hasActiveFilters
                ? 'Try a different search or view, or reset the filters.'
                : 'Register your first sample to start the registry.'
            }
            action={
              hasActiveFilters ? (
                <Button icon={RotateCcw} onClick={resetFilters}>
                  Reset filters
                </Button>
              ) : permissions.canRegisterSample ? (
                <Button icon={Plus} onClick={onOpenNewSample}>
                  New sample
                </Button>
              ) : null
            }
          />
        ) : (
          <>
            {/* Mobile card list (< md) */}
            <ul className={`${viewMode === 'table' ? 'block md:hidden' : 'hidden'} divide-y divide-slate-100`}>
              {visibleSamples.map((sample) => {
                const isSelected = selectedIds.has(sample._id);
                return (
                  <li
                    key={sample._id}
                    onClick={() => openSample(sample)}
                    className={`p-4 transition-colors cursor-pointer ${isSelected ? 'bg-brand-50/50' : 'hover:bg-slate-50'}`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="pt-0.5 flex-shrink-0">{renderRowCheckbox(sample)}</div>
                      <div className="flex-1 min-w-0 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <QrThumb sample={sample} className="w-10 h-10" />
                            <div className="min-w-0">
                              <div className="font-mono text-xs font-medium text-slate-500 truncate">{sample.sampleId}</div>
                              <div className="text-sm font-semibold text-slate-900 leading-tight mt-0.5 truncate">{sample.name}</div>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                            <StatusBadge status={sample.status} size="sm" />
                            <ExpiryBadge expiryDate={sample.expiryDate} />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                          <Badge tone={sampleTypeTone(sample.type)} size="sm">{sample.type}</Badge>
                          <span className="text-slate-900 font-medium">
                            {sample.quantity} <span className="font-normal text-slate-500">{sample.unit}</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{slotLabel(sample)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{sample.temperatureReq || '-80°C'}</span>
                        </div>

                        <div
                          className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="text-xs text-slate-500 truncate min-w-0">
                            By <span className="text-slate-700 font-medium">{sample.registeredBy}</span>
                          </span>
                          <div className="flex items-center gap-1.5">
                            {permissions.canCreateTransfer && (
                              <Button size="xs" icon={ArrowRightLeft} onClick={() => onOpenTransferModal(sample)}>
                                Move
                              </Button>
                            )}
                            {permissions.canEditSample && (
                              <Button size="xs" icon={Edit3} onClick={() => onOpenEditSample(sample)}>
                                Edit
                              </Button>
                            )}
                            <Button size="xs" icon={Eye} onClick={() => openSample(sample)}>
                              View
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {viewMode === 'board' ? (
              /* Drag-and-drop status board */
              <div className="p-4 sm:p-5 bg-slate-50">
                <p className="mb-3 text-xs text-slate-500">
                  {permissions.canEditSample
                    ? 'Drag cards between columns, or use the selector on a card, to change status.'
                    : 'Status overview (read-only for your role).'}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-3">
                  {SAMPLE_STATUSES.map((status) => {
                    const colSamples = visibleSamples.filter(s => s.status === status);
                    const isDropTarget = dragOverColumn === status;
                    return (
                      <section
                        key={status}
                        aria-label={`${status} column`}
                        onDragOver={(e) => {
                          if (!permissions.canEditSample) return;
                          e.preventDefault();
                          setDragOverColumn(status);
                        }}
                        onDragLeave={() => setDragOverColumn(null)}
                        onDrop={(e) => handleDropOnColumn(e, status)}
                        className={`min-w-0 rounded-xl bg-slate-100 border border-slate-200 p-2.5 flex flex-col min-h-[240px] transition-colors ${
                          isDropTarget ? 'kanban-column-drop' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between px-1 pb-2.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <Dot tone={sampleStatusTone(status)} />
                            <h2 className="text-[13px] font-semibold text-slate-900 truncate">{status}</h2>
                          </div>
                          <span className="px-1.5 rounded text-[11px] font-medium tabular-nums bg-white text-slate-600 border border-slate-200">
                            {colSamples.length}
                          </span>
                        </div>

                        <div className="space-y-2 flex-1">
                          {colSamples.length === 0 ? (
                            <div className="h-20 rounded-lg border border-dashed border-slate-300 flex items-center justify-center text-xs text-slate-400">
                              {permissions.canEditSample ? 'Drop a sample here' : 'No samples'}
                            </div>
                          ) : (
                            colSamples.map((sample) => (
                              <div
                                key={sample._id}
                                draggable={permissions.canEditSample}
                                onDragStart={() => setDraggedSampleId(sample._id)}
                                onDragEnd={() => {
                                  setDraggedSampleId(null);
                                  setDragOverColumn(null);
                                }}
                                onClick={() => openSample(sample)}
                                className={`p-3 rounded-lg bg-white border border-slate-200 hover:border-slate-300 cursor-pointer space-y-2 transition-colors ${
                                  draggedSampleId === sample._id ? 'opacity-50' : ''
                                }`}
                              >
                                <div className="flex items-start justify-between gap-1.5">
                                  <div className="flex items-center gap-1 min-w-0">
                                    {permissions.canEditSample && (
                                      <GripVertical className="w-3.5 h-3.5 text-slate-300 flex-shrink-0 cursor-grab" aria-hidden="true" />
                                    )}
                                    <span className="font-mono text-[11px] font-medium text-slate-500 truncate">{sample.sampleId}</span>
                                  </div>
                                  <Badge tone={sampleTypeTone(sample.type)} size="sm" className="flex-shrink-0">{sample.type}</Badge>
                                </div>

                                <div className="text-[13px] font-medium text-slate-900 truncate" title={sample.name}>
                                  {sample.name}
                                </div>

                                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                                  <span className="truncate font-mono">{slotLabel(sample)}</span>
                                  <ExpiryBadge expiryDate={sample.expiryDate} className="flex-shrink-0" />
                                </div>

                                {permissions.canEditSample && (
                                  <div className="pt-2 border-t border-slate-100" onClick={(e) => e.stopPropagation()}>
                                    <Select
                                      size="sm"
                                      aria-label={`Change status for ${sample.sampleId}`}
                                      value={sample.status}
                                      onChange={(e) => handleStatusUpdate(sample._id, e.target.value)}
                                      className="text-xs"
                                    >
                                      {SAMPLE_STATUSES.map((s) => (
                                        <option key={s} value={s}>{s}</option>
                                      ))}
                                    </Select>
                                  </div>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      </section>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* Desktop / tablet table (>= md) with a sticky header and expandable rows.
                 Lower-priority columns drop out on narrower screens, so the table never scrolls sideways. */
              <div className="hidden md:block">
                <table className="w-full table-fixed text-left border-separate border-spacing-0 text-[13px]">
                  <thead>
                    <tr>
                      <th scope="col" className={`${TH} w-10 pl-4 pr-0`}>
                        <input
                          type="checkbox"
                          className={`${CHECKBOX_CLS} align-middle`}
                          checked={allSelected}
                          ref={(el) => {
                            if (el) el.indeterminate = someSelected;
                          }}
                          onChange={toggleSelectAll}
                          aria-label="Select all samples on this page"
                        />
                      </th>
                      <SortHeader label="Sample ID" sortKey="id" sort={sort} onSort={handleSort} className={isCompact ? 'w-[150px]' : 'w-[200px]'} />
                      <SortHeader label="Sample" sortKey="name" sort={sort} onSort={handleSort} />
                      <th scope="col" className={`${TH} ${COL.amount} w-[104px]`}>Amount</th>
                      <th scope="col" className={`${TH} ${COL.storage} w-[152px]`}>Storage</th>
                      <SortHeader label="Status" sortKey="status" sort={sort} onSort={handleSort} className="w-[128px]" />
                      <SortHeader label="Registered" sortKey="registered" sort={sort} onSort={handleSort} className={`${COL.registered} w-[120px]`} />
                      <th scope="col" className={`${TH} w-[148px] text-right`}>Actions</th>
                    </tr>
                  </thead>
                  <tbody className="[&>tr:last-child>td]:border-b-0">
                    {visibleSamples.map((sample) => {
                      const isExpanded = expandedRowId === sample._id;
                      const isSelected = selectedIds.has(sample._id);
                      const stage = getSampleStage(sample);
                      const tone = sampleStatusTone(sample.status);
                      return (
                        <React.Fragment key={sample._id}>
                          <tr
                            onClick={() => openSample(sample)}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? 'bg-brand-50/50' : isExpanded ? 'bg-slate-50' : 'hover:bg-slate-50'
                            }`}
                          >
                            {/* Select */}
                            <td className={`${TD} pl-4 pr-0`} onClick={(e) => e.stopPropagation()}>
                              {renderRowCheckbox(sample)}
                            </td>

                            {/* ID + QR */}
                            <td className={TD}>
                              <div className="flex items-center gap-2 min-w-0">
                                <button
                                  type="button"
                                  aria-label={isExpanded ? `Collapse ${sample.sampleId} details` : `Expand ${sample.sampleId} details`}
                                  aria-expanded={isExpanded}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setExpandedRowId(isExpanded ? null : sample._id);
                                  }}
                                  className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70"
                                >
                                  <ChevronDown
                                    className={`w-4 h-4 transition-transform duration-200 ${isExpanded ? '' : '-rotate-90'}`}
                                    aria-hidden="true"
                                  />
                                </button>
                                {!isCompact && <QrThumb sample={sample} />}
                                <div className="min-w-0">
                                  <div className="font-mono text-xs font-medium text-slate-900 truncate" title={sample.sampleId}>
                                    {sample.sampleId}
                                  </div>
                                  <div className="text-xs text-slate-500 truncate">
                                    {sample.donorId ? `Donor ${sample.donorId}` : 'Primary batch'}
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* Name, type, temperature */}
                            <td className={TD}>
                              <div className="font-medium text-slate-900 truncate" title={sample.name}>{sample.name}</div>
                              <div className="flex items-center gap-1.5 mt-1 min-w-0">
                                <Badge tone={sampleTypeTone(sample.type)} size="sm">{sample.type}</Badge>
                                <span className="text-xs text-slate-500 truncate">{sample.temperatureReq || '-80°C'}</span>
                              </div>
                            </td>

                            {/* Quantity + concentration */}
                            <td className={`${TD} ${COL.amount}`}>
                              <div className="text-slate-900 font-medium truncate">
                                {sample.quantity} <span className="text-slate-500 font-normal">{sample.unit}</span>
                              </div>
                              {sample.concentration && (
                                <div className="text-xs text-slate-500 truncate" title={sample.concentration}>
                                  {sample.concentration}
                                </div>
                              )}
                            </td>

                            {/* Storage path + slot */}
                            <td className={`${TD} ${COL.storage}`}>
                              <div className="text-slate-700 truncate" title={sample.storagePath || 'Unassigned'}>
                                {sample.storagePath || 'Unassigned'}
                              </div>
                              {sample.storageLocation?.position && (
                                <div className="text-xs text-slate-500 font-mono truncate">Slot {sample.storageLocation.position}</div>
                              )}
                            </td>

                            {/* Status + expiry */}
                            <td className={TD}>
                              <div className="flex flex-col items-start gap-1">
                                <StatusBadge status={sample.status} size="sm" />
                                <ExpiryBadge expiryDate={sample.expiryDate} />
                              </div>
                            </td>

                            {/* Registered by */}
                            <td className={`${TD} ${COL.registered}`}>
                              <div className="text-slate-700 truncate" title={sample.registeredBy}>{sample.registeredBy}</div>
                              <div className="text-xs text-slate-500">{formatDate(sample.createdAt)}</div>
                            </td>

                            {/* Actions */}
                            <td className={`${TD} text-right`}>
                              {renderTableActions(sample)}
                            </td>
                          </tr>

                          {/* Inline quick view */}
                          {isExpanded && (
                            <tr className="bg-slate-50">
                              <td colSpan={8} className="px-5 py-4 border-b border-slate-100">
                                <div className="expandable-row-panel grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                                  <div className="lg:col-span-5 space-y-2">
                                    <div className="flex items-center justify-between text-xs">
                                      <span className="text-slate-500">
                                        Journey stage: <span className="font-medium text-slate-900">{stage.label}</span>
                                      </span>
                                      <span className="text-slate-500 tabular-nums">Step {stage.step} of 4</span>
                                    </div>
                                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                      <div
                                        className={`h-full rounded-full stage-progress-fill ${TONE_BAR[tone] || TONE_BAR.neutral}`}
                                        style={{ width: `${stage.pct}%` }}
                                      />
                                    </div>
                                    <div className="flex justify-between text-[11px] text-slate-400">
                                      {JOURNEY_STEPS.map((label, i) => (
                                        <span key={label} className={stage.step >= i + 1 ? 'text-slate-700 font-medium' : ''}>
                                          {label}
                                        </span>
                                      ))}
                                    </div>
                                  </div>

                                  <dl className="lg:col-span-5 grid grid-cols-3 gap-4">
                                    <div className="min-w-0">
                                      <dt className="text-[11px] text-slate-500">Amount</dt>
                                      <dd className="text-xs font-medium text-slate-900 truncate" title={sample.concentration || undefined}>
                                        {sample.quantity} {sample.unit}
                                        {sample.concentration ? `, ${sample.concentration}` : ''}
                                      </dd>
                                    </div>
                                    <div className="min-w-0">
                                      <dt className="text-[11px] text-slate-500">Storage</dt>
                                      <dd className="text-xs font-medium text-slate-900 truncate" title={sample.storagePath || 'Unassigned'}>
                                        {sample.storagePath || 'Unassigned'}
                                        {sample.storageLocation?.position ? `, slot ${sample.storageLocation.position}` : ''}
                                      </dd>
                                    </div>
                                    <div className="min-w-0">
                                      <dt className="text-[11px] text-slate-500">Registered</dt>
                                      <dd className="text-xs font-medium text-slate-900 truncate" title={sample.registeredBy}>
                                        {sample.registeredBy}, {formatDate(sample.createdAt, { day: '2-digit', month: 'short' })}
                                      </dd>
                                    </div>
                                  </dl>

                                  <div className="lg:col-span-2 flex items-center lg:justify-end">
                                    <Button size="sm" icon={Eye} onClick={() => openSample(sample)}>
                                      Open timeline
                                    </Button>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {isBoard ? (
              /* Board summary: the board holds every matching sample */
              <div className="px-4 py-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
                <div>
                  Showing <span className="font-medium text-slate-900 tabular-nums">{visibleSamples.length}</span>
                  {savedView !== 'all' ? (
                    <> of <span className="tabular-nums">{samples.length}</span></>
                  ) : null}{' '}
                  sample{(savedView !== 'all' ? samples.length : visibleSamples.length) === 1 ? '' : 's'}
                </div>
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5">
                    <Dot tone={sampleStatusTone('Stored')} />
                    Stored <span className="tabular-nums text-slate-700">{visibleSamples.filter(s => s.status === 'Stored').length}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Dot tone={sampleStatusTone('In Transit')} />
                    In transit <span className="tabular-nums text-slate-700">{visibleSamples.filter(s => s.status === 'In Transit').length}</span>
                  </span>
                </div>
              </div>
            ) : (
              <Pagination
                page={pageData?.page || page}
                pages={pageData?.pages || 1}
                total={pageData?.total || 0}
                limit={pageData?.limit || PAGE_SIZE}
                onChange={goToPage}
              />
            )}
          </>
        )}
      </div>

      {/* Bulk actions: sticks to the bottom of the viewport while rows are selected */}
      {showBulkBar && (
        <div className="sticky bottom-4 z-20" role="region" aria-label="Bulk actions">
          <div className="mx-auto max-w-2xl flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 sm:px-4 py-2.5 shadow-lg">
            <span className="mr-auto inline-flex items-center gap-2 text-[13px] font-medium text-slate-900 tabular-nums" aria-live="polite">
              {bulkBusy && <Spinner size="sm" />}
              {selectedCount} selected
            </span>
            <Button size="sm" icon={Printer} onClick={() => onOpenPrintSheet(selectedSamples)} disabled={bulkBusy}>
              Print labels
            </Button>
            {permissions.canEditSample && (
              <div className="w-36">
                <Select
                  size="sm"
                  value=""
                  onChange={(e) => handleBulkStatus(e.target.value)}
                  disabled={bulkBusy}
                  aria-label="Change status of selected samples"
                  className="text-xs"
                >
                  <option value="" disabled>Change status</option>
                  {SAMPLE_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </Select>
              </div>
            )}
            <Button size="sm" variant="ghost" icon={X} onClick={clearSelection} disabled={bulkBusy}>
              Clear
            </Button>
          </div>
        </div>
      )}
    </Page>
  );
}
