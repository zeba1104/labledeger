import React, { useState, useEffect, useId, useRef } from 'react';
import {
  FileText,
  Plus,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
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
  Textarea,
  SearchInput,
  Badge,
  RoleBadge,
  Dot,
  Card,
  DataItem,
  Page,
  PageHeader,
  EmptyState,
  Alert,
  LoadingState,
  Spinner,
} from '../ui';
import { experimentStatusTone, sampleTypeTone, formatDate } from '../../lib/statusStyles';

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

/** Small labelled block inside the reading view. */
function ReaderSection({ label, children }) {
  return (
    <section>
      <h3 className="text-xs font-medium text-slate-500 mb-2">{label}</h3>
      {children}
    </section>
  );
}

/** Reading view for one experiment: used in the right pane and in the phone drawer. */
function ExperimentReader({ exp, onOpenSampleDetails, showHeader = true }) {
  const hasSamples = exp.sampleIds && exp.sampleIds.length > 0;
  const hasTags = exp.tags && exp.tags.length > 0;

  return (
    <article className="space-y-8">
      <header className="space-y-6 pb-6 border-b border-slate-100">
        {showHeader && (
          <div className="flex items-start justify-between gap-4">
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 leading-snug min-w-0 break-words">
              {exp.title}
            </h2>
            <Badge tone={experimentStatusTone(exp.status)} dot className="flex-shrink-0 mt-1">
              {exp.status}
            </Badge>
          </div>
        )}
        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-4">
          <DataItem label="Protocol">{exp.protocolName || '—'}</DataItem>
          <DataItem label="Author">
            <span className="inline-flex flex-wrap items-center gap-1.5">
              <span>{exp.author || '—'}</span>
              {exp.authorRole && <RoleBadge role={exp.authorRole} size="sm" />}
            </span>
          </DataItem>
          <DataItem label="Date">
            <span className="tabular-nums">{formatDate(exp.date)}</span>
          </DataItem>
        </dl>
      </header>

      <ReaderSection label="Linked samples">
        {hasSamples ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {exp.sampleIds.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => onOpenSampleDetails && onOpenSampleDetails({ sampleId: id })}
                className="px-2 py-0.5 rounded-md border border-slate-200 bg-slate-50 font-mono text-xs text-slate-700 hover:bg-slate-100 hover:border-slate-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70"
                title={`Open ${id}`}
              >
                {id}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-[13px] text-slate-500">No samples linked.</p>
        )}
      </ReaderSection>

      <ReaderSection label="Procedure and observations">
        {exp.notes ? (
          <p className="text-[13px] text-slate-700 leading-relaxed whitespace-pre-line break-words">{exp.notes}</p>
        ) : (
          <p className="text-[13px] text-slate-500">No notes recorded.</p>
        )}
      </ReaderSection>

      {exp.results && (
        <Alert tone="success" icon={CheckCircle2} title="Results">
          <p className="whitespace-pre-line break-words">{exp.results}</p>
        </Alert>
      )}

      {hasTags && (
        <ReaderSection label="Tags">
          <div className="flex flex-wrap items-center gap-1.5">
            {exp.tags.map((tag) => (
              <Badge key={tag} tone="neutral" size="sm">
                {tag}
              </Badge>
            ))}
          </div>
        </ReaderSection>
      )}
    </article>
  );
}

export default function ExperimentNotesView({ onOpenSampleDetails }) {
  const { user, permissions } = useAuth();
  const [experiments, setExperiments] = useState([]);
  const [samples, setSamples] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Selection (two-pane on desktop, drawer on smaller screens)
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const [selectedId, setSelectedId] = useState(null);
  const [readerOpen, setReaderOpen] = useState(false);
  const [listFocused, setListFocused] = useState(false);
  const listRef = useRef(null);
  const listId = useId();

  // Create drawer state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [protocolName, setProtocolName] = useState('Standard High-Fidelity PCR Assay');
  const [selectedSampleIds, setSelectedSampleIds] = useState([]);
  const [sampleQuery, setSampleQuery] = useState('');
  const [notes, setNotes] = useState('');
  const [results, setResults] = useState('');
  const [tagsInput, setTagsInput] = useState('PCR, Genomics');
  const [status, setStatus] = useState('Completed');
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const pickerId = useId();

  useEffect(() => {
    fetchExperiments();
    loadSamples();
  }, [search]);

  // Keep a valid selection: default to the first experiment.
  useEffect(() => {
    if (!experiments.length) {
      setSelectedId(null);
      return;
    }
    setSelectedId((prev) => (prev && experiments.some((x) => x._id === prev) ? prev : experiments[0]._id));
  }, [experiments]);

  // Keep the selected row in view while arrowing through the list.
  useEffect(() => {
    if (!selectedId || !listRef.current) return;
    const el = listRef.current.querySelector(`[data-exp-id="${CSS.escape(String(selectedId))}"]`);
    if (el) el.scrollIntoView({ block: 'nearest' });
  }, [selectedId]);

  const fetchExperiments = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search.trim()) params.search = search.trim();
      const data = await api.getExperiments(params);
      setExperiments(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadSamples = async () => {
    try {
      const data = await api.getSamples();
      setSamples(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateExperiment = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!title.trim()) {
      setFormError('Enter a title for the experiment.');
      return;
    }
    if (!notes.trim()) {
      setFormError('Record the procedure and observations before saving.');
      return;
    }

    setFormLoading(true);
    try {
      const tags = tagsInput.split(',').map(t => t.trim()).filter(Boolean);
      await api.createExperiment({
        title,
        protocolName,
        sampleIds: selectedSampleIds,
        notes,
        results,
        tags,
        status,
        date: new Date().toISOString().split('T')[0]
      });

      setIsModalOpen(false);
      setTitle('');
      setNotes('');
      setResults('');
      setSelectedSampleIds([]);
      fetchExperiments();
    } catch (err) {
      setFormError(err.message || 'Could not save the experiment note. Try again.');
    } finally {
      setFormLoading(false);
    }
  };

  const toggleSampleSelection = (sampleId) => {
    setSelectedSampleIds(prev =>
      prev.includes(sampleId) ? prev.filter(id => id !== sampleId) : [...prev, sampleId]
    );
  };

  const q = sampleQuery.trim().toLowerCase();
  const visibleSamples = q
    ? samples.filter((s) =>
        [s.sampleId, s.name, s.type].some((v) => String(v || '').toLowerCase().includes(q))
      )
    : samples;

  const closeModal = () => setIsModalOpen(false);

  const selected = experiments.find((x) => x._id === selectedId) || null;
  const optionId = (id) => `${listId}-opt-${id}`;

  const selectExperiment = (id) => {
    setSelectedId(id);
    if (!isDesktop) setReaderOpen(true);
  };

  const handleListKeyDown = (e) => {
    if (!experiments.length) return;
    const idx = experiments.findIndex((x) => x._id === selectedId);
    let next = null;
    if (e.key === 'ArrowDown') next = idx < 0 ? 0 : Math.min(idx + 1, experiments.length - 1);
    else if (e.key === 'ArrowUp') next = idx < 0 ? 0 : Math.max(idx - 1, 0);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = experiments.length - 1;
    else if ((e.key === 'Enter' || e.key === ' ') && !isDesktop && selected) {
      e.preventDefault();
      setReaderOpen(true);
      return;
    }
    if (next === null) return;
    e.preventDefault();
    setSelectedId(experiments[next]._id);
  };

  const initialLoading = loading && experiments.length === 0;
  // On phones the highlight only means something once a row is opened or the list has keyboard focus.
  const showSelection = isDesktop || readerOpen || listFocused;

  return (
    <Page>
      <PageHeader
        title="Experiment notes"
        count={experiments.length}
        description="Protocols, assay results and observations, linked to the samples they used."
        actions={
          permissions.canWriteExperiments && (
            <Button variant="primary" icon={Plus} onClick={() => setIsModalOpen(true)}>
              New experiment
            </Button>
          )
        }
      />

      <Card
        padding="none"
        className="overflow-hidden lg:grid lg:grid-cols-[360px_minmax(0,1fr)] lg:h-[calc(100vh-14rem)] lg:min-h-[480px]"
      >
        {/* List pane */}
        <div className="flex flex-col min-h-0 min-w-0 lg:border-r lg:border-slate-100">
          <div className="flex items-center gap-2 p-3 border-b border-slate-100 flex-shrink-0">
            <SearchInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, protocol, author"
              aria-label="Search experiments"
              className="flex-1 min-w-0"
            />
            {loading && !initialLoading && <Spinner size="sm" label="Updating" className="flex-shrink-0 text-slate-400" />}
            <IconButton icon={RefreshCw} label="Refresh" size="md" onClick={fetchExperiments} className="flex-shrink-0" />
          </div>

          {initialLoading ? (
            <LoadingState label="Loading experiments…" />
          ) : experiments.length === 0 ? (
            <EmptyState
              compact
              icon={FileText}
              title={search.trim() ? 'No matching experiments' : 'No experiment notes'}
              description={
                search.trim()
                  ? 'Try a different title, protocol or author.'
                  : 'Record PCR runs, assays or sequencing protocols and link them to the samples used.'
              }
            />
          ) : (
            <ul
              ref={listRef}
              role="listbox"
              aria-label="Experiments"
              tabIndex={0}
              aria-activedescendant={selectedId && showSelection ? optionId(selectedId) : undefined}
              onKeyDown={handleListKeyDown}
              onFocus={() => setListFocused(true)}
              onBlur={() => setListFocused(false)}
              className="flex-1 min-h-0 lg:overflow-y-auto divide-y divide-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-400/70"
            >
              {experiments.map((exp) => {
                const active = showSelection && exp._id === selectedId;
                return (
                  <li
                    key={exp._id}
                    id={optionId(exp._id)}
                    data-exp-id={exp._id}
                    role="option"
                    aria-selected={active}
                    onClick={() => selectExperiment(exp._id)}
                    className={`relative flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors ${
                      active ? 'bg-brand-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    {active && <span className="absolute left-0 inset-y-0 w-0.5 bg-brand-600" aria-hidden="true" />}
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium text-slate-900 truncate">{exp.title}</p>
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 min-w-0">
                        <span className="inline-flex items-center gap-1.5 flex-shrink-0">
                          <Dot tone={experimentStatusTone(exp.status)} />
                          {exp.status}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums flex-shrink-0">{formatDate(exp.date)}</span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0 lg:hidden" aria-hidden="true" />
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Reading pane (desktop only) */}
        <div className="hidden lg:block min-h-0 min-w-0 overflow-y-auto">
          {selected ? (
            <div className="px-8 py-8 max-w-[720px]">
              <ExperimentReader exp={selected} onOpenSampleDetails={onOpenSampleDetails} />
            </div>
          ) : (
            !initialLoading && (
              <EmptyState
                className="h-full"
                icon={FileText}
                title={experiments.length ? 'Nothing selected' : 'Nothing to read yet'}
                description={
                  experiments.length
                    ? 'Pick an experiment from the list to read its protocol, samples and results.'
                    : 'Experiment notes appear here once they are recorded.'
                }
              />
            )
          )}
        </div>
      </Card>

      {/* Reading view on smaller screens */}
      <Drawer
        open={!isDesktop && readerOpen && Boolean(selected)}
        onClose={() => setReaderOpen(false)}
        title={selected?.title}
        headerExtra={
          selected && (
            <Badge tone={experimentStatusTone(selected.status)} dot>
              {selected.status}
            </Badge>
          )
        }
        size="lg"
      >
        {selected && (
          <ExperimentReader exp={selected} onOpenSampleDetails={onOpenSampleDetails} showHeader={false} />
        )}
      </Drawer>

      <Drawer
        open={isModalOpen}
        onClose={closeModal}
        title="New experiment"
        description="Record a procedure and link the samples it used."
        icon={FileText}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={closeModal}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="exp-form" loading={formLoading}>
              Save experiment
            </Button>
          </>
        }
      >
        <form id="exp-form" onSubmit={handleCreateExperiment} className="space-y-4">
          {formError && (
            <Alert tone="danger" icon={AlertCircle}>
              {formError}
            </Alert>
          )}

          <Field label="Title" required>
            <Input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Targeted PCR amplification for exon 7 variant"
              required
            />
          </Field>

          <Field label="Protocol / SOP">
            <Input
              type="text"
              value={protocolName}
              onChange={(e) => setProtocolName(e.target.value)}
              placeholder="e.g. Standard high-fidelity PCR assay v3.2"
            />
          </Field>

          <div role="group" aria-labelledby={`${pickerId}-label`}>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span id={`${pickerId}-label`} className="text-[13px] font-medium text-slate-700">
                Linked samples
              </span>
              <span className="text-xs text-slate-500 tabular-nums">
                {selectedSampleIds.length} selected
              </span>
            </div>
            <div className="rounded-lg border border-slate-200 overflow-hidden">
              <div className="p-2 border-b border-slate-100 bg-slate-50">
                <SearchInput
                  size="sm"
                  value={sampleQuery}
                  onChange={(e) => setSampleQuery(e.target.value)}
                  placeholder="Filter samples by ID, name or type"
                  aria-label="Filter samples"
                />
              </div>
              <ul className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                {visibleSamples.length === 0 ? (
                  <li className="px-3 py-4 text-center text-xs text-slate-500">
                    {samples.length === 0 ? 'No samples in the registry yet.' : 'No samples match this filter.'}
                  </li>
                ) : (
                  visibleSamples.map((s) => {
                    const isSelected = selectedSampleIds.includes(s.sampleId);
                    return (
                      <li key={s._id}>
                        <label
                          className={`flex items-center gap-2.5 px-3 py-2 cursor-pointer transition-colors ${
                            isSelected ? 'bg-brand-50' : 'hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSampleSelection(s.sampleId)}
                            className="h-4 w-4 rounded border-slate-300 accent-[rgb(var(--c-brand-600))] flex-shrink-0"
                          />
                          <span className="font-mono text-xs text-slate-700 flex-shrink-0">{s.sampleId}</span>
                          <span className="text-[13px] text-slate-600 truncate min-w-0 flex-1">{s.name}</span>
                          {s.type && (
                            <Badge tone={sampleTypeTone(s.type)} size="sm" className="flex-shrink-0">
                              {s.type}
                            </Badge>
                          )}
                        </label>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>
          </div>

          <Field label="Procedure and observations" required>
            <Textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Used samples 0001 and 0002 for PCR. 35 cycles at 60 °C…"
              required
            />
          </Field>

          <Field label="Results" optional>
            <Textarea
              rows={2}
              value={results}
              onChange={(e) => setResults(e.target.value)}
              placeholder="e.g. Clear 450 bp band on 1.5% agarose gel"
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Status">
              <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="Completed">Completed</option>
                <option value="In Progress">In progress</option>
                <option value="Inconclusive">Inconclusive</option>
              </Select>
            </Field>

            <Field label="Tags" hint="Separate tags with commas.">
              <Input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="PCR, Genomics, Gel"
              />
            </Field>
          </div>
        </form>
      </Drawer>
    </Page>
  );
}
