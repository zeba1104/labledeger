import React, { useState, useEffect } from 'react';
import {
  ArrowRightLeft,
  ArrowRight,
  Plus,
  Check,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
  X,
  Clock,
  Send,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  Button,
  Modal,
  Field,
  Input,
  Select,
  SearchInput,
  Badge,
  Card,
  Page,
  PageHeader,
  Toolbar,
  EmptyState,
  Alert,
  LoadingState,
  Tabs,
  useToast,
  useConfirm,
} from '../ui';
import { transferStatusTone, formatDate, formatDateTime } from '../../lib/statusStyles';

// Transfers by Researchers and Technicians are saved as 'Pending Approval' and the
// sample stays put until an Admin approves (PUT /transfers/:id/approve, moves the
// sample) or rejects (PUT /transfers/:id/reject, sample stays). Admin transfers
// complete immediately.
const AWAITING_APPROVAL = ['Pending Approval', 'Pending'];

// Set by the dashboard's "Review" button so this view opens on the Approvals tab
const TRANSFERS_TAB_KEY = 'labledger_transfers_tab';

/* ---------------- Day grouping ---------------- */
function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function dayKey(value) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? 'none' : String(startOfDay(d));
}

function dayLabel(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'No date';
  const diff = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return formatDate(d, { day: 'numeric', month: 'short', year: 'numeric' });
}

// Keeps the server's newest-first order and starts a new group whenever the day changes
function groupByDay(list) {
  const groups = [];
  list.forEach((t) => {
    const key = dayKey(t.date);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(t);
    else groups.push({ key, label: dayLabel(t.date), items: [t] });
  });
  return groups;
}

function formatTime(value) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

export default function TransferLogView({
  onOpenSampleDetails,
  isModalOpen,
  setIsModalOpen,
  preselectedSample = null
}) {
  const { user, permissions } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [transfers, setTransfers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [approvingId, setApprovingId] = useState(null);

  // Unfiltered list behind the Approvals and My requests tabs
  const [allTransfers, setAllTransfers] = useState([]);
  const [allLoaded, setAllLoaded] = useState(false);
  const [tab, setTab] = useState(null); // null until the first load decides the default

  // Transfer form modal state
  const [samplesList, setSamplesList] = useState([]);
  const [selectedSampleId, setSelectedSampleId] = useState('');
  const [targetLocation, setTargetLocation] = useState('');
  const [custodian, setCustodian] = useState(user?.name || '');
  const [reason, setReason] = useState('experiment');
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  // Dashboard "Review" hand-off: open the Approvals tab once, then forget it
  useEffect(() => {
    let requested = null;
    try {
      requested = sessionStorage.getItem(TRANSFERS_TAB_KEY);
      if (requested !== null) sessionStorage.removeItem(TRANSFERS_TAB_KEY);
    } catch {
      requested = null;
    }
    if (requested === 'approvals' && permissions.canApproveTransfer) {
      setTab('approvals');
    }
  }, []);

  useEffect(() => {
    fetchTransfers();
  }, [search, statusFilter]);

  useEffect(() => {
    if (isModalOpen) {
      loadSamples();
      if (preselectedSample) {
        setSelectedSampleId(preselectedSample.sampleId);
      }
      setCustodian(user?.name || '');
      setFormError('');
    }
  }, [isModalOpen, preselectedSample, user]);

  const fetchTransfers = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.sampleId = search;
      if (statusFilter) params.status = statusFilter;
      const data = await api.getTransfers(params);
      setTransfers(data);
      // With no filters this is the full list, so the other tabs can reuse it
      if (!search && !statusFilter) {
        setAllTransfers(data);
        setAllLoaded(true);
      }
    } catch (err) {
      console.error(err);
      if (!search && !statusFilter) setAllLoaded(true);
    } finally {
      setLoading(false);
    }
  };

  const fetchAllTransfers = async () => {
    try {
      const data = await api.getTransfers();
      setAllTransfers(data);
    } catch (err) {
      console.error(err);
    } finally {
      setAllLoaded(true);
    }
  };

  // Refreshes the filtered list, plus the full list when filters are active
  const refreshTransfers = () => {
    fetchTransfers();
    if (search || statusFilter) fetchAllTransfers();
  };

  const loadSamples = async () => {
    try {
      const data = await api.getSamples();
      setSamplesList(data);
      if (!selectedSampleId && data.length > 0) {
        setSelectedSampleId(data[0].sampleId);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateTransfer = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!selectedSampleId) {
      setFormError('Select the sample you want to move.');
      return;
    }
    if (!targetLocation.trim()) {
      setFormError('Enter the destination freezer, room or shelf.');
      return;
    }
    if (!reason.trim()) {
      setFormError('Enter a reason for the transfer, for example experiment, PCR test or quality inspection.');
      return;
    }

    setFormLoading(true);
    try {
      const res = await api.createTransfer({
        sampleId: selectedSampleId,
        targetLocation,
        custodian: custodian || user?.name,
        reason
      });
      setIsModalOpen(false);
      setTargetLocation('');
      setReason('experiment');
      refreshTransfers();
      if (res?.pendingApproval) {
        toast.info('Sent for approval', `${selectedSampleId} will move to ${targetLocation} once an admin approves it.`);
      } else {
        toast.success('Transfer logged', `${selectedSampleId} moved to ${targetLocation}.`);
      }
    } catch (err) {
      setFormError(err.message || 'Could not record the transfer. Try again.');
    } finally {
      setFormLoading(false);
    }
  };

  const handleApprove = async (transferId) => {
    if (!permissions.canApproveTransfer) {
      toast.error('Not allowed', 'Only the PI / lab owner (Admin) can approve transfers.');
      return;
    }
    setApprovingId(transferId);
    try {
      const res = await api.approveTransfer(transferId);
      toast.success(
        'Transfer approved',
        res?.transfer ? `${res.transfer.sampleId} moved to ${res.transfer.targetLocation}.` : undefined
      );
      refreshTransfers();
    } catch (err) {
      toast.error('Approval failed', err.message || 'Try again in a moment.');
    } finally {
      setApprovingId(null);
    }
  };

  const handleReject = async (t) => {
    if (!permissions.canApproveTransfer) {
      toast.error('Not allowed', 'Only the PI / lab owner (Admin) can reject transfers.');
      return;
    }
    const ok = await confirm({
      title: `Reject transfer of ${t.sampleId}?`,
      description: `${t.movedBy}'s request to move it to ${t.targetLocation} will be closed. The sample stays where it is, and the rejection is recorded in the audit log.`,
      confirmLabel: 'Reject transfer',
      tone: 'danger',
    });
    if (!ok) return;
    setApprovingId(t._id);
    try {
      await api.rejectTransfer(t._id);
      toast.success('Transfer rejected', `${t.sampleId} was not moved.`);
      refreshTransfers();
    } catch (err) {
      toast.error('Rejection failed', err.message || 'Try again in a moment.');
    } finally {
      setApprovingId(null);
    }
  };

  const pendingCount = transfers.filter((t) => AWAITING_APPROVAL.includes(t.status)).length;
  const pendingAll = allTransfers.filter((t) => AWAITING_APPROVAL.includes(t.status));
  const myRequests = allTransfers.filter((t) => t.movedBy === user?.name);

  const showApprovalsTab = permissions.canApproveTransfer;
  const showMineTab = permissions.canCreateTransfer;

  // Default tab once the first list arrives: Approvals for admins with something to review
  useEffect(() => {
    if (tab !== null || !allLoaded) return;
    setTab(showApprovalsTab && pendingAll.length > 0 ? 'approvals' : 'all');
  }, [allLoaded, tab, showApprovalsTab, pendingAll.length]);

  let activeTab = tab || 'all';
  if ((activeTab === 'approvals' && !showApprovalsTab) || (activeTab === 'mine' && !showMineTab)) activeTab = 'all';

  const tabs = [
    ...(showApprovalsTab ? [{ id: 'approvals', label: 'Approvals', count: pendingAll.length }] : []),
    { id: 'all', label: 'All transfers' },
    ...(showMineTab ? [{ id: 'mine', label: 'My requests', count: myRequests.length }] : []),
  ];

  const closeModal = () => setIsModalOpen(false);

  const rowProps = {
    canApprove: permissions.canApproveTransfer,
    approvingId,
    onApprove: handleApprove,
    onReject: handleReject,
  };

  return (
    <Page>
      <PageHeader
        title="Transfer log"
        count={transfers.length}
        description="Chain of custody for every sample move between freezers, racks and people."
        actions={
          permissions.canCreateTransfer && (
            <Button variant="primary" icon={Plus} onClick={() => setIsModalOpen(true)}>
              Initiate transfer
            </Button>
          )
        }
      />

      <Tabs tabs={tabs} value={activeTab} onChange={setTab} />

      {/* Approvals: admin inbox */}
      {activeTab === 'approvals' && (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
            <p className="text-[13px] text-slate-500">
              The sample moves only after you approve. Rejecting a request keeps the sample where it is.
            </p>
            <Button size="sm" icon={RefreshCw} onClick={refreshTransfers} className="self-start sm:self-auto">
              Refresh
            </Button>
          </div>
          <Card padding="none" className="overflow-hidden">
            {!allLoaded ? (
              <LoadingState label="Loading approvals…" />
            ) : pendingAll.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="Nothing to review"
                description="Transfer requests from researchers and technicians will appear here for approval."
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {pendingAll.map((t) => (
                  <TransferRow key={t._id} t={t} {...rowProps} />
                ))}
              </ul>
            )}
          </Card>
        </>
      )}

      {/* All transfers: search, status filter, grouped by day */}
      {activeTab === 'all' && (
        <>
          <Toolbar>
            <SearchInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by sample ID, e.g. LAB-2026-0001"
              aria-label="Search transfers by sample ID"
              className="w-full lg:max-w-sm lg:flex-1"
            />
            <div className="flex items-center gap-2 lg:ml-auto">
              <div className="flex-1 lg:flex-initial lg:w-52">
                <Select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter by transfer status"
                >
                  <option value="">All statuses</option>
                  <option value="Completed">Completed</option>
                  <option value="Pending Approval">Pending approval</option>
                  <option value="Rejected">Rejected</option>
                </Select>
              </div>
              <Button icon={RefreshCw} onClick={refreshTransfers}>
                Refresh
              </Button>
            </div>
          </Toolbar>

          {!loading && pendingCount > 0 && statusFilter !== 'Pending Approval' && (
            <Alert
              tone="warning"
              icon={Clock}
              title={`${pendingCount} transfer${pendingCount === 1 ? '' : 's'} waiting for approval`}
              action={
                <Button size="sm" onClick={() => setStatusFilter('Pending Approval')}>
                  Show pending
                </Button>
              }
            >
              {permissions.canApproveTransfer
                ? 'The samples move only after you approve. Reject a request to keep the sample where it is.'
                : 'An admin needs to approve these before the samples move.'}
            </Alert>
          )}

          <Card padding="none" className="overflow-hidden">
            {loading ? (
              <LoadingState label="Loading transfers…" />
            ) : transfers.length === 0 ? (
              <EmptyState
                icon={ArrowRightLeft}
                title={search || statusFilter ? 'No matching transfers' : 'No transfers yet'}
                description={
                  search || statusFilter
                    ? 'Try another sample ID or status.'
                    : 'Every move of a sample between freezers, racks or people is recorded here.'
                }
              />
            ) : (
              groupByDay(transfers).map((group, i) => (
                <section key={group.key} aria-label={group.label} className={i > 0 ? 'border-t border-slate-100' : ''}>
                  <h2 className="px-4 sm:px-6 py-2 text-xs font-medium text-slate-500 bg-slate-50 border-b border-slate-100">
                    {group.label}
                  </h2>
                  <ul className="divide-y divide-slate-100">
                    {group.items.map((t) => (
                      <TransferRow key={t._id} t={t} timeOnly={group.key !== 'none'} {...rowProps} />
                    ))}
                  </ul>
                </section>
              ))
            )}
          </Card>
        </>
      )}

      {/* My requests: the signed-in user's own transfers */}
      {activeTab === 'mine' && (
        <Card padding="none" className="overflow-hidden">
          {!allLoaded ? (
            <LoadingState label="Loading your requests…" />
          ) : myRequests.length === 0 ? (
            <EmptyState
              icon={Send}
              title="No requests yet"
              description="Transfers you start are listed here with their status."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {myRequests.map((t) => (
                <TransferRow key={t._id} t={t} {...rowProps} />
              ))}
            </ul>
          )}
        </Card>
      )}

      <Modal
        open={Boolean(isModalOpen)}
        onClose={closeModal}
        title="Initiate transfer"
        description="Move a sample between freezers, racks or labs."
        icon={ArrowRightLeft}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={closeModal}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="transfer-form" loading={formLoading}>
              Create transfer
            </Button>
          </>
        }
      >
        <form id="transfer-form" onSubmit={handleCreateTransfer} className="space-y-4">
          {formError && (
            <Alert tone="danger" icon={AlertCircle}>
              {formError}
            </Alert>
          )}

          <Field label="Sample" required>
            <Select
              value={selectedSampleId}
              onChange={(e) => setSelectedSampleId(e.target.value)}
              className="font-mono"
              required
            >
              {samplesList.map((s) => (
                <option key={s._id} value={s.sampleId}>
                  {s.sampleId} — {s.name} ({s.storagePath || 'Unassigned'})
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Destination" required>
            <Input
              type="text"
              value={targetLocation}
              onChange={(e) => setTargetLocation(e.target.value)}
              placeholder="e.g. Ultra-low freezer 2 > Shelf 3 > Box Blue #2 > Pos B4"
              required
            />
          </Field>

          <Field label="Custodian" hint="The person receiving or moving the sample.">
            <Input
              type="text"
              value={custodian}
              onChange={(e) => setCustodian(e.target.value)}
              placeholder="Custodian name"
            />
          </Field>

          <Field label="Reason" required>
            <Input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. experiment, PCR test, quality inspection"
              required
            />
          </Field>
        </form>
      </Modal>
    </Page>
  );
}

/* ---------------- Row ---------------- */

/** Compact "from → to" chip. Completed: old place struck through. Rejected: the destination is struck through. */
function RouteChip({ t, awaitingApproval, rejected }) {
  const completed = !awaitingApproval && !rejected;
  return (
    <div className="mt-2 inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs">
      <span className={`break-words min-w-0 ${completed ? 'line-through text-slate-400' : 'text-slate-500'}`}>
        {t.sourceLocation || 'Unassigned'}
      </span>
      <ArrowRight className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" aria-label="to" />
      <span className={`break-words min-w-0 ${rejected ? 'line-through text-slate-400' : 'font-medium text-slate-900'}`}>
        {t.targetLocation}
      </span>
    </div>
  );
}

function TransferRow({ t, timeOnly = false, canApprove, approvingId, onApprove, onReject }) {
  const awaitingApproval = AWAITING_APPROVAL.includes(t.status);
  const rejected = t.status === 'Rejected';
  return (
    <li className="px-4 sm:px-6 py-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="font-mono text-xs text-slate-500">{t.sampleId}</span>
            <span className="text-sm font-medium text-slate-900">{t.sampleName}</span>
          </div>

          <RouteChip t={t} awaitingApproval={awaitingApproval} rejected={rejected} />

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
            <span>
              {awaitingApproval || rejected ? 'Requested by' : 'Moved by'} <span className="text-slate-700">{t.movedBy}</span>
            </span>
            <span>
              Custodian <span className="text-slate-700">{t.custodian}</span>
            </span>
            {t.reason && (
              <span>
                Reason <span className="text-slate-700">{t.reason}</span>
              </span>
            )}
            {t.approvedBy && (
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                Approved by <span className="text-slate-700">{t.approvedBy}</span>
              </span>
            )}
            {rejected && t.rejectedBy && (
              <span className="inline-flex flex-wrap items-center gap-1">
                <X className="w-3.5 h-3.5 text-danger-600" aria-hidden="true" />
                Rejected by <span className="text-slate-700">{t.rejectedBy}</span>
                {t.rejectionReason ? <span className="text-slate-500">: {t.rejectionReason}</span> : null}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end flex-shrink-0">
          <Badge tone={transferStatusTone(t.status)} dot>
            {t.status}
          </Badge>
          <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap" title={formatDateTime(t.date)}>
            {timeOnly ? formatTime(t.date) : formatDateTime(t.date)}
          </span>
          {canApprove && awaitingApproval && (
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                icon={X}
                disabled={approvingId !== null}
                onClick={() => onReject(t)}
              >
                Reject
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={Check}
                loading={approvingId === t._id}
                disabled={approvingId !== null && approvingId !== t._id}
                onClick={() => onApprove(t._id)}
              >
                Approve
              </Button>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}
