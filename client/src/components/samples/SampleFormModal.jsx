import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  FlaskConical,
  AlertCircle,
  CheckCircle2,
  Check,
  ArrowLeft,
  ArrowRight,
  Pencil,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  Modal,
  Button,
  Field,
  Input,
  Select,
  Textarea,
  Alert,
  DataItem,
  StatusBadge,
  Spinner,
  Skeleton,
  SegmentedControl,
  useToast,
} from '../ui';
import { CONTAINER_OPTIONS } from '../../lib/tube';
import { sampleTypeSwatch, formatDate } from '../../lib/statusStyles';

// three.js is only downloaded when the 3D slot picker is actually shown
const SlotPicker3D = React.lazy(() => import('../three/SlotPicker3D'));

const SLOT_VIEW_KEY = 'labledger_slot_picker_view';
const SLOT_VIEW_OPTIONS = [
  { value: '2d', label: '2D' },
  { value: '3d', label: '3D' },
];

// Remembered choice, else 3D on large screens and 2D under 1024px
function initialSlotView() {
  try {
    const saved = window.localStorage.getItem(SLOT_VIEW_KEY);
    if (saved === '2d' || saved === '3d') return saved;
  } catch {}
  try {
    return window.matchMedia?.('(min-width: 1024px)').matches ? '3d' : '2d';
  } catch {
    return '2d';
  }
}

// If the 3D chunk fails to load, fall back to the 2D grid instead of breaking the form
class SlotPickerBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err) {
    console.error('3D slot picker failed to load:', err);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const STEPS = [
  { key: 'what', label: 'What' },
  { key: 'where', label: 'Where' },
  { key: 'review', label: 'Review' },
];
const LAST_STEP = STEPS.length - 1;

const TYPE_OPTIONS = [
  { value: 'Blood', label: 'Blood (EDTA / heparin)' },
  { value: 'DNA', label: 'Purified genomic DNA' },
  { value: 'RNA', label: 'Total RNA isolate' },
  { value: 'Serum', label: 'Serum albumin' },
  { value: 'Enzyme', label: 'Enzyme / polymerase' },
  { value: 'Cell Culture', label: 'Cell culture / line' },
  { value: 'Saliva', label: 'Saliva / swab' },
  { value: 'Tissue', label: 'Tissue biopsy' },
  { value: 'Plasma', label: 'Plasma' },
  { value: 'Proteins', label: 'Recombinant protein' },
];

const STATUS_OPTIONS = [
  { value: 'Stored', label: 'Stored' },
  { value: 'In Transit', label: 'In transit' },
  { value: 'In Use', label: 'In use (active experiment)' },
  { value: 'Disposed', label: 'Disposed / archived' },
  { value: 'Quarantined', label: 'Quarantined (quality hold)' },
];

const UNIT_OPTIONS = [
  { value: 'ml', label: 'Millilitres (ml)' },
  { value: 'µl', label: 'Microlitres (µl)' },
  { value: 'mg', label: 'Milligrams (mg)' },
  { value: 'µg', label: 'Micrograms (µg)' },
  { value: 'vials', label: 'Cryovials' },
  { value: 'aliquots', label: 'Aliquots' },
  { value: 'tubes', label: 'Tubes' },
];

const TEMPERATURE_OPTIONS = [
  { value: '-80°C', label: 'Ultra-low freezer (-80°C)' },
  { value: '-20°C', label: 'Standard freezer (-20°C)' },
  { value: '4°C', label: 'Cold room / fridge (4°C)' },
  { value: '20°C', label: 'Room temperature (20°C)' },
  { value: '-196°C', label: 'Liquid nitrogen vapour (-196°C)' },
];

const labelOf = (options, value) => options.find((o) => o.value === value)?.label || value;
// DataItem shows a dash when its value is undefined
const orDash = (v) => (v === '' || v == null ? undefined : v);

const FIELD_SELECTOR =
  'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])';

export default function SampleFormModal({
  isOpen,
  onClose,
  onSampleSaved,
  sampleToEdit = null,
  prefilledLocation = null // { boxId, position, path }
}) {
  const { user } = useAuth();
  const toast = useToast();
  const [name, setName] = useState('');
  const [type, setType] = useState('Blood');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('ml');
  const [concentration, setConcentration] = useState('');
  const [donorId, setDonorId] = useState('');
  const [temperatureReq, setTemperatureReq] = useState('-80°C');
  const [expiryDate, setExpiryDate] = useState('');
  const [containerVolumeMl, setContainerVolumeMl] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState('Stored');

  // Storage selection
  const [storageTree, setStorageTree] = useState([]);
  const [selectedBoxId, setSelectedBoxId] = useState('');
  const [selectedPosition, setSelectedPosition] = useState('');
  const [boxData, setBoxData] = useState(null);
  const [boxLoading, setBoxLoading] = useState(false);
  const [boxesList, setBoxesList] = useState([]);
  const [slotView, setSlotView] = useState(initialSlotView);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Step flow
  const [step, setStep] = useState(0);
  const [maxVisited, setMaxVisited] = useState(0);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorFocusTick, setErrorFocusTick] = useState(0);
  const panelRef = useRef(null);
  const focusOnStepChange = useRef(false);

  const isEditing = Boolean(sampleToEdit);

  useEffect(() => {
    if (isOpen) {
      setStep(0);
      setMaxVisited(0);
      setFieldErrors({});
      loadStorageNodes();
      if (sampleToEdit) {
        setName(sampleToEdit.name || '');
        setType(sampleToEdit.type || 'Blood');
        setQuantity(sampleToEdit.quantity || '');
        setUnit(sampleToEdit.unit || 'ml');
        setConcentration(sampleToEdit.concentration || '');
        setDonorId(sampleToEdit.donorId || '');
        setTemperatureReq(sampleToEdit.temperatureReq || '-80°C');
        setExpiryDate(sampleToEdit.expiryDate ? sampleToEdit.expiryDate.split('T')[0] : '');
        setContainerVolumeMl(sampleToEdit.containerVolumeMl ? String(sampleToEdit.containerVolumeMl) : '');
        setNotes(sampleToEdit.notes || '');
        setStatus(sampleToEdit.status || 'Stored');
        if (sampleToEdit.storageLocation) {
          setSelectedBoxId(sampleToEdit.storageLocation.boxId || '');
          setSelectedPosition(sampleToEdit.storageLocation.position || '');
        }
      } else {
        // Reset form
        setName('');
        setType('Blood');
        setQuantity('');
        setUnit('ml');
        setConcentration('');
        setDonorId('');
        setTemperatureReq('-80°C');
        setExpiryDate('');
        setContainerVolumeMl('');
        setNotes('');
        setStatus('Stored');
        if (prefilledLocation) {
          setSelectedBoxId(prefilledLocation.boxId || '');
          setSelectedPosition(prefilledLocation.position || '');
        } else {
          setSelectedBoxId('');
          setSelectedPosition('');
        }
      }
      setError('');
    }
  }, [isOpen, sampleToEdit, prefilledLocation]);

  const loadStorageNodes = async () => {
    try {
      const data = await api.getStorageTree();
      setStorageTree(data.tree || []);
      const boxes = (data.allNodes || []).filter(n => n.type === 'box');
      setBoxesList(boxes);
      // Functional update so a box set while the tree was loading (prefill, edit) is kept
      if (boxes.length > 0) {
        setSelectedBoxId((current) => current || boxes[0]._id);
      }
    } catch (err) {
      console.error('Error fetching storage tree:', err);
    }
  };

  // Load the selected box's slot grid (again on every open, so occupancy is fresh)
  useEffect(() => {
    if (!isOpen) return undefined;
    if (!selectedBoxId) {
      setBoxData(null);
      return undefined;
    }
    let cancelled = false;
    setBoxLoading(true);
    api.getBoxGrid(selectedBoxId)
      .then((res) => { if (!cancelled) setBoxData(res); })
      .catch((err) => { if (!cancelled) { console.error(err); setBoxData(null); } })
      .finally(() => { if (!cancelled) setBoxLoading(false); });
    return () => { cancelled = true; };
  }, [selectedBoxId, isOpen]);

  // Grid for the selected box only (ignore a stale response for a previous box)
  const activeGrid = boxData && boxData.box?._id === selectedBoxId ? boxData : null;

  const cellsByPosition = useMemo(() => {
    const map = new Map();
    (activeGrid?.grid || []).forEach((row) =>
      (row.cells || []).forEach((cell) => map.set(String(cell.position).toUpperCase(), cell))
    );
    return map;
  }, [activeGrid]);

  // A slot holding the sample being edited still counts as free for that sample
  const isTaken = (cell) =>
    Boolean(cell?.isOccupied) && !(sampleToEdit && cell.sample?._id === sampleToEdit._id);

  // Cells for the 3D picker, with the same "taken" rule as the 2D grid
  const pickerCells = useMemo(
    () => [...cellsByPosition.values()].map((cell) => ({ ...cell, isOccupied: isTaken(cell) })),
    // isTaken only depends on sampleToEdit
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cellsByPosition, sampleToEdit]
  );

  const changeSlotView = (next) => {
    setSlotView(next);
    try { window.localStorage.setItem(SLOT_VIEW_KEY, next); } catch {}
  };

  // Move focus to the new step's first field after Next / Back / stepper clicks
  useEffect(() => {
    if (!focusOnStepChange.current) return;
    focusOnStepChange.current = false;
    const panel = panelRef.current;
    if (!panel) return;
    panel.closest('[data-modal-body]')?.scrollTo({ top: 0 });
    const target = step === LAST_STEP ? panel : panel.querySelector(FIELD_SELECTOR) || panel;
    target.focus({ preventScroll: true });
  }, [step]);

  // Focus the first invalid field after a failed Next
  useEffect(() => {
    if (!errorFocusTick) return;
    panelRef.current?.querySelector('[aria-invalid="true"]')?.focus();
  }, [errorFocusTick]);

  if (!isOpen) return null;

  const clearFieldError = (key) => {
    if (fieldErrors[key]) setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validateStep = (index) => {
    const errs = {};
    if (index === 0) {
      if (!name.trim()) {
        errs.name = 'Please provide a specimen name or identifier.';
      }
      if (!quantity || Number(quantity) <= 0) {
        errs.quantity = 'Quantity must be a positive number greater than 0.';
      }
      if (!unit.trim()) {
        errs.unit = 'Please specify the specimen measurement unit (e.g. ml, µl, vials).';
      }
    }
    if (index === 1) {
      const pos = selectedPosition.trim().toUpperCase();
      if (pos && selectedBoxId && activeGrid) {
        const cell = cellsByPosition.get(pos);
        if (!cell) {
          errs.position = `Slot ${pos} isn't in this box. Use a row letter and column number, e.g. A4.`;
        } else if (isTaken(cell)) {
          errs.position = `Slot ${pos} already holds ${cell.sample?.sampleId || 'another sample'}. Choose a free slot.`;
        }
      }
    }
    return Object.fromEntries(Object.entries(errs).filter(([, v]) => v));
  };

  const showErrors = (errs) => {
    setFieldErrors(errs);
    setErrorFocusTick((t) => t + 1);
  };

  const moveToStep = (index) => {
    focusOnStepChange.current = true;
    setStep(index);
    setMaxVisited((m) => Math.max(m, index));
  };

  const canJumpTo = (index) => isEditing || index <= maxVisited;

  // Going back is always allowed; going forward validates every step on the way
  const goTo = (target) => {
    if (target === step || target < 0 || target > LAST_STEP) return;
    if (target < step) {
      setFieldErrors({});
      moveToStep(target);
      return;
    }
    if (!canJumpTo(target)) return;
    for (let i = 0; i < target; i++) {
      const errs = validateStep(i);
      if (Object.keys(errs).length) {
        if (i !== step) moveToStep(i);
        showErrors(errs);
        return;
      }
    }
    setFieldErrors({});
    moveToStep(target);
  };

  const goNext = () => {
    const errs = validateStep(step);
    if (Object.keys(errs).length) {
      showErrors(errs);
      return;
    }
    setFieldErrors({});
    moveToStep(Math.min(step + 1, LAST_STEP));
  };

  // Enter in a single-line field moves on instead of submitting early
  const handleFormKeyDown = (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent?.isComposing) return;
    const t = e.target;
    const isTextInput =
      t.tagName === 'INPUT' && !['button', 'submit', 'reset', 'checkbox', 'radio'].includes(t.type);
    if (isTextInput && step < LAST_STEP) {
      e.preventDefault();
      goNext();
    }
  };

  const targetBox = boxesList.find(b => b._id === selectedBoxId);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (step < LAST_STEP) {
      goNext();
      return;
    }
    setError('');

    // Validations (every step, in case something changed after it was checked)
    for (let i = 0; i < LAST_STEP; i++) {
      const errs = validateStep(i);
      if (Object.keys(errs).length) {
        moveToStep(i);
        showErrors(errs);
        return;
      }
    }

    // Storage path calculation
    let storagePath = 'Unassigned';
    let storageLocation = null;

    if (selectedBoxId) {
      const posStr = selectedPosition.trim().toUpperCase();
      storageLocation = {
        boxId: selectedBoxId,
        position: posStr
      };
      storagePath = `${targetBox?.path || targetBox?.name || 'Box'} > Position ${posStr || 'Unassigned'}`;
    }

    setLoading(true);
    try {
      if (sampleToEdit) {
        await api.updateSample(sampleToEdit._id, {
          name,
          type,
          quantity: Number(quantity),
          unit,
          concentration,
          donorId,
          temperatureReq,
          expiryDate: expiryDate ? new Date(expiryDate).toISOString() : null,
          containerVolumeMl: containerVolumeMl ? Number(containerVolumeMl) : null,
          status,
          notes,
          storageLocation,
          storagePath
        });
        toast.success('Changes saved', `${name} was updated.`);
      } else {
        await api.createSample({
          name,
          type,
          quantity: Number(quantity),
          unit,
          concentration,
          donorId,
          temperatureReq,
          expiryDate: expiryDate ? new Date(expiryDate).toISOString() : null,
          containerVolumeMl: containerVolumeMl ? Number(containerVolumeMl) : null,
          status,
          notes,
          storageLocation,
          storagePath
        });

        // Small celebratory burst in brand-ish colours
        try {
          confetti({
            particleCount: 50,
            spread: 60,
            origin: { y: 0.6 },
            colors: ['#dc2626', '#e11d48', '#f59e0b', '#10b981']
          });
        } catch {}
        toast.success('Sample registered', `${name} was added with a new sample ID and QR label.`);
      }

      onSampleSaved();
      onClose();
    } catch (err) {
      setError(err.message || 'Error saving sample record.');
    } finally {
      setLoading(false);
    }
  };

  /* ---------------- Derived display values ---------------- */
  const positionUpper = selectedPosition.trim().toUpperCase();
  const cols = activeGrid?.dimensions?.cols || activeGrid?.grid?.[0]?.cells?.length || 0;
  const rows = activeGrid?.dimensions?.rows || activeGrid?.grid?.length || 0;
  const allCells = [...cellsByPosition.values()];
  const freeCount = allCells.filter((c) => !isTaken(c)).length;
  const containerLabel = containerVolumeMl
    ? labelOf(CONTAINER_OPTIONS, containerVolumeMl)
    : undefined;
  const locationText = selectedBoxId
    ? `${targetBox?.name || 'Box'}${positionUpper ? `, slot ${positionUpper}` : ', no slot'}`
    : undefined;

  /* ---------------- Pieces ---------------- */
  const stepper = (
    <nav aria-label="Progress" className="sticky top-0 z-10 bg-white border-b border-slate-100 px-5 sm:px-6 py-3">
      <ol className="flex items-center gap-2 sm:gap-3">
        {STEPS.map((s, i) => {
          const isCurrent = i === step;
          const isDone = i < step;
          const reachable = canJumpTo(i);
          const circleCls = isCurrent
            ? 'bg-brand-600 text-white'
            : isDone
              ? 'bg-brand-50 text-brand-700'
              : 'bg-slate-100 text-slate-500';
          const labelCls = isCurrent
            ? 'text-slate-900 font-medium'
            : isDone
              ? 'text-slate-700'
              : 'text-slate-500';
          return (
            <li key={s.key} className={`flex items-center gap-2 sm:gap-3 ${i < LAST_STEP ? 'flex-1' : ''}`}>
              <button
                type="button"
                onClick={() => goTo(i)}
                disabled={!reachable || isCurrent}
                aria-current={isCurrent ? 'step' : undefined}
                className="group flex items-center gap-2 rounded-md py-0.5 pr-1 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70 disabled:cursor-default"
              >
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-medium tabular-nums flex-shrink-0 transition-colors ${circleCls}`}>
                  {isDone ? <Check className="w-3 h-3" strokeWidth={3} aria-hidden="true" /> : i + 1}
                </span>
                <span className={`${labelCls} ${!isCurrent && reachable ? 'group-hover:text-slate-900' : ''}`}>
                  {s.label}
                  {isDone && <span className="sr-only"> (completed)</span>}
                </span>
              </button>
              {i < LAST_STEP && (
                <span
                  aria-hidden="true"
                  className={`h-px flex-1 min-w-[1rem] transition-colors ${isDone ? 'bg-brand-500' : 'bg-slate-200'}`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );

  const stepWhat = (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4">
      <Field label="Sample name" required className="sm:col-span-2" error={fieldErrors.name}>
        <Input
          type="text"
          value={name}
          onChange={(e) => { setName(e.target.value); clearFieldError('name'); }}
          placeholder="e.g. Purified genomic DNA (patient #44)"
          required
          data-autofocus
        />
      </Field>

      <Field label="Type" required>
        <Select value={type} onChange={(e) => setType(e.target.value)}>
          {TYPE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Select>
      </Field>

      <Field label="Container size" optional hint="Shows how full the tube is in the 3D view.">
        <Select value={containerVolumeMl} onChange={(e) => setContainerVolumeMl(e.target.value)}>
          {CONTAINER_OPTIONS.map((o) => (
            <option key={o.value || 'none'} value={o.value}>{o.label}</option>
          ))}
        </Select>
      </Field>

      <Field label="Quantity" required error={fieldErrors.quantity}>
        <Input
          type="number"
          step="any"
          value={quantity}
          onChange={(e) => { setQuantity(e.target.value); clearFieldError('quantity'); }}
          placeholder="e.g. 50"
          required
        />
      </Field>

      <Field label="Unit" required error={fieldErrors.unit}>
        <Select value={unit} onChange={(e) => { setUnit(e.target.value); clearFieldError('unit'); }}>
          {UNIT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Select>
      </Field>

      <Field label="Concentration / purity" optional>
        <Input
          type="text"
          value={concentration}
          onChange={(e) => setConcentration(e.target.value)}
          placeholder="e.g. 150 ng/µl (A260/280: 1.8)"
        />
      </Field>

      <Field label="Donor ID / lot" optional>
        <Input
          type="text"
          value={donorId}
          onChange={(e) => setDonorId(e.target.value)}
          placeholder="e.g. DONOR-9912 or LOT-2026-B"
        />
      </Field>

      <Field label="Expiry date" optional hint="Used for automatic expiry alerts.">
        <Input
          type="date"
          value={expiryDate}
          onChange={(e) => setExpiryDate(e.target.value)}
        />
      </Field>

      <Field label="Storage temperature">
        <Select value={temperatureReq} onChange={(e) => setTemperatureReq(e.target.value)}>
          {TEMPERATURE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Select>
      </Field>
    </div>
  );

  const slotGrid = (() => {
    if (!selectedBoxId) {
      return (
        <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-[13px] text-slate-500">
          Choose a box to see its free slots.
        </p>
      );
    }
    if (!activeGrid) {
      return (
        <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-200 px-4 py-6 text-[13px] text-slate-500">
          {boxLoading ? (
            <>
              <Spinner size="sm" />
              Loading slots…
            </>
          ) : (
            'Slots for this box could not be loaded. You can still type a slot below.'
          )}
        </div>
      );
    }
    return (
      <div
        role="group"
        aria-label={`Slots in ${activeGrid.box?.name || 'this box'}`}
        className="grid gap-1 w-full"
        style={{
          gridTemplateColumns: `1.25rem repeat(${cols}, minmax(0, 1fr))`,
          maxWidth: `${1.25 + cols * 2.25}rem`,
        }}
      >
        <span aria-hidden="true" />
        {Array.from({ length: cols }, (_, i) => (
          <span key={`col-${i}`} aria-hidden="true" className="text-center font-mono text-xs text-slate-400">
            {i + 1}
          </span>
        ))}
        {activeGrid.grid.map((row) => (
          <React.Fragment key={row.rowName}>
            <span aria-hidden="true" className="flex items-center justify-center font-mono text-xs text-slate-400">
              {row.rowName}
            </span>
            {row.cells.map((cell) => {
              const pos = String(cell.position).toUpperCase();
              const taken = isTaken(cell);
              const selected = !taken && pos === positionUpper;
              const stateCls = taken
                ? `${sampleTypeSwatch(cell.sample?.type)} cursor-not-allowed`
                : selected
                  ? 'bg-brand-50 border border-brand-600 ring-1 ring-brand-600'
                  : 'bg-slate-50 border border-slate-200 hover:border-slate-400 hover:bg-white';
              return (
                <button
                  key={pos}
                  type="button"
                  disabled={taken}
                  onClick={() => {
                    setSelectedPosition(selected ? '' : pos);
                    clearFieldError('position');
                  }}
                  title={taken ? cell.sample?.sampleId : `Slot ${pos}`}
                  aria-label={taken ? `${pos}, occupied by ${cell.sample?.sampleId}` : `${pos}, free`}
                  aria-pressed={taken ? undefined : selected}
                  className={`aspect-square w-full rounded-[5px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70 ${stateCls}`}
                />
              );
            })}
          </React.Fragment>
        ))}
      </div>
    );
  })();

  // 2D grid or the lazily loaded 3D view; both share selectedPosition (and the typed input)
  const slotPicker =
    activeGrid && slotView === '3d' ? (
      <SlotPickerBoundary fallback={slotGrid}>
        <React.Suspense fallback={<Skeleton className="w-full h-72 sm:h-80" />}>
          <SlotPicker3D
            rows={rows}
            cols={cols}
            cells={pickerCells}
            selected={positionUpper}
            onSelect={(pos) => {
              setSelectedPosition(pos);
              clearFieldError('position');
            }}
            fallback={slotGrid}
          />
        </React.Suspense>
      </SlotPickerBoundary>
    ) : (
      slotGrid
    );

  const stepWhere = (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4">
        <Field label="Box">
          <Select
            value={selectedBoxId}
            onChange={(e) => {
              setSelectedBoxId(e.target.value);
              setSelectedPosition('');
              clearFieldError('position');
            }}
          >
            <option value="">Choose a box</option>
            {boxesList.map(b => (
              <option key={b._id} value={b._id}>
                {b.name} ({b.temperature || '-80°C'})
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Status">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="pt-6 border-t border-slate-100 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex items-baseline gap-3">
            <p className="text-[13px] font-medium text-slate-700">Slot</p>
            {activeGrid && (
              <p className="text-xs text-slate-500">
                <span className="font-medium text-slate-700 tabular-nums">{freeCount}</span> of{' '}
                <span className="tabular-nums">{allCells.length}</span> free
              </p>
            )}
          </div>
          {activeGrid && (
            <SegmentedControl
              size="sm"
              ariaLabel="Slot picker view"
              options={SLOT_VIEW_OPTIONS}
              value={slotView}
              onChange={changeSlotView}
            />
          )}
        </div>

        {slotPicker}

        {activeGrid && (
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="w-3 h-3 rounded-[3px] bg-slate-50 border border-slate-200" />
              Free
            </li>
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="w-3 h-3 rounded-[3px] bg-brand-50 border border-brand-600" />
              Selected
            </li>
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="w-3 h-3 rounded-[3px] bg-slate-400" />
              Occupied (colour shows sample type)
            </li>
          </ul>
        )}

        <Field
          label="Or type a slot"
          hint="Row letter and column number, e.g. A4."
          error={fieldErrors.position}
          className="sm:max-w-[14rem]"
        >
          <Input
            type="text"
            value={selectedPosition}
            onChange={(e) => {
              setSelectedPosition(e.target.value.toUpperCase());
              clearFieldError('position');
            }}
            placeholder="A4"
            maxLength={4}
            autoComplete="off"
            spellCheck={false}
            className="font-mono uppercase tracking-wide"
          />
        </Field>
      </div>
    </div>
  );

  const reviewHeader = (title, target, editLabel) => (
    <div className="flex items-center justify-between gap-3 mb-4">
      <h3 className="text-[13px] font-semibold text-slate-900 tracking-tight">{title}</h3>
      <Button variant="link" size="sm" icon={Pencil} onClick={() => goTo(target)} aria-label={editLabel}>
        Edit
      </Button>
    </div>
  );

  const stepReview = (
    <div className="space-y-6">
      <section>
        {reviewHeader('What', 0, 'Edit sample details')}
        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-4">
          <DataItem label="Name" className="col-span-2 sm:col-span-3">{orDash(name.trim())}</DataItem>
          <DataItem label="Type">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className={`w-2 h-2 rounded-full flex-shrink-0 ${sampleTypeSwatch(type)}`} />
              {labelOf(TYPE_OPTIONS, type)}
            </span>
          </DataItem>
          <DataItem label="Quantity">{quantity !== '' ? `${quantity} ${unit}` : undefined}</DataItem>
          <DataItem label="Container size">{containerLabel}</DataItem>
          <DataItem label="Concentration / purity">{orDash(concentration)}</DataItem>
          <DataItem label="Donor ID / lot">{orDash(donorId)}</DataItem>
          <DataItem label="Expiry date">{expiryDate ? formatDate(`${expiryDate}T00:00:00`) : undefined}</DataItem>
          <DataItem label="Storage temperature">{labelOf(TEMPERATURE_OPTIONS, temperatureReq)}</DataItem>
        </dl>
      </section>

      <section className="pt-6 border-t border-slate-100">
        {reviewHeader('Where', 1, 'Edit storage location')}
        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-4">
          <DataItem label="Location" className="col-span-2">{locationText || 'Unassigned'}</DataItem>
          <DataItem label="Status">
            <StatusBadge status={status} size="sm" />
          </DataItem>
        </dl>
      </section>

      <div className="pt-6 border-t border-slate-100">
        <Field label="Notes" optional>
          <Textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="IRB protocol, freeze-thaw cycles, biohazard precautions…"
          />
        </Field>
      </div>
    </div>
  );

  const footer = (
    <>
      <Button variant="secondary" onClick={onClose} className="mr-auto">
        Cancel
      </Button>
      {step > 0 && (
        <Button variant="secondary" icon={ArrowLeft} onClick={() => goTo(step - 1)} disabled={loading}>
          Back
        </Button>
      )}
      {step < LAST_STEP ? (
        // Distinct keys so React never reuses the Next button as the submit button mid-click
        <Button key="next" variant="primary" iconRight={ArrowRight} onClick={goNext}>
          Next
        </Button>
      ) : (
        <Button
          key="submit"
          variant="primary"
          type="submit"
          form="sample-form"
          icon={CheckCircle2}
          loading={loading}
        >
          {sampleToEdit ? 'Save changes' : 'Register sample'}
        </Button>
      )}
    </>
  );

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      size="lg"
      icon={FlaskConical}
      title={sampleToEdit ? 'Edit sample' : 'Register sample'}
      description={
        sampleToEdit
          ? <span className="font-mono">{sampleToEdit.sampleId}</span>
          : 'A sample ID and a scannable QR label are created automatically.'
      }
      footer={footer}
      bodyClassName="p-0"
    >
      {stepper}
      <form
        id="sample-form"
        onSubmit={handleSubmit}
        onKeyDown={handleFormKeyDown}
        noValidate
        className="px-5 sm:px-6 py-6 space-y-4"
      >
        {error && (
          <Alert tone="danger" icon={AlertCircle}>
            {error}
          </Alert>
        )}

        <div
          ref={panelRef}
          tabIndex={-1}
          aria-label={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step].label}`}
          role="group"
          className="focus:outline-none"
        >
          {step === 0 && stepWhat}
          {step === 1 && stepWhere}
          {step === 2 && stepReview}
        </div>
      </form>
    </Modal>
  );
}
