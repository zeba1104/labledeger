import React, { useState, useEffect, useMemo, Suspense, lazy } from 'react';
import {
  Box,
  Thermometer,
  Plus,
  ChevronRight,
  Info,
  FolderTree,
  ChevronDown,
  LayoutGrid,
  Cuboid,
  Building2,
  Refrigerator,
  Layers,
  Server,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  Page,
  PageHeader,
  Button,
  Card,
  CardHeader,
  Badge,
  DataItem,
  EmptyState,
  FilterChips,
  LoadingState,
  SegmentedControl,
} from '../ui';
import { sampleTypeSwatch, sampleTypeTone, formatDate } from '../../lib/statusStyles';

// three.js is downloaded only when the 3D view is shown
const StorageExplorer3D = lazy(() => import('../three/StorageExplorer3D'));

const VIEW_KEY = 'labledger_storage_view';

// Icons for each level of the location tree
const TYPE_ICON = { room: Building2, freezer: Refrigerator, shelf: Layers, rack: Server, box: Box };
const TREE_ROOT = '__root__';
const TREE_INDENT = 14; // px per level

function canUse3D() {
  try {
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

// 3D by default on desktop when WebGL works; phones and old browsers start in 2D
function initialView() {
  try {
    const saved = localStorage.getItem(VIEW_KEY);
    if (saved === '2d' || saved === '3d') return saved === '3d' && !canUse3D() ? '2d' : saved;
  } catch { /* storage blocked */ }
  return window.matchMedia?.('(min-width: 1024px)').matches && canUse3D() ? '3d' : '2d';
}

export default function StorageMap({
  onOpenSampleDetails,
  onRegisterInSlot,
  onOpenAddStorageNode
}) {
  const { permissions } = useAuth();
  const [treeData, setTreeData] = useState([]);
  const [allNodes, setAllNodes] = useState([]);
  const [selectedBoxId, setSelectedBoxId] = useState('');
  const [boxGridData, setBoxGridData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingBox, setLoadingBox] = useState(false);
  const [hoveredCell, setHoveredCell] = useState(null);
  const [selectedPosition, setSelectedPosition] = useState(null);
  const [viewMode, setViewModeState] = useState(initialView);
  const setViewMode = (mode) => {
    setViewModeState(mode);
    try { localStorage.setItem(VIEW_KEY, mode); } catch { /* storage blocked */ }
  };

  useEffect(() => {
    loadStorageHierarchy();
  }, []);

  const loadStorageHierarchy = async () => {
    try {
      setLoading(true);
      const res = await api.getStorageTree();
      setTreeData(res.tree || []);
      setAllNodes(res.allNodes || []);

      // Auto select the first box
      const boxes = (res.allNodes || []).filter(n => n.type === 'box');
      if (boxes.length > 0) {
        setSelectedBoxId(boxes[0]._id);
      }
    } catch (err) {
      console.error('Error loading storage tree:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setSelectedPosition(null);
    setHoveredCell(null);
    if (selectedBoxId) {
      loadBoxGrid(selectedBoxId);
    }
  }, [selectedBoxId]);

  const loadBoxGrid = async (boxId) => {
    try {
      setLoadingBox(true);
      const res = await api.getBoxGrid(boxId);
      setBoxGridData(res);
    } catch (err) {
      console.error('Error loading box grid:', err);
    } finally {
      setLoadingBox(false);
    }
  };

  const registerInSlot = (position) => {
    onRegisterInSlot({
      boxId: selectedBoxId,
      position,
      path: boxGridData?.box?.path
    });
  };

  const handleCellClick = (cell) => {
    setSelectedPosition(cell.position);
    if (cell.isOccupied && cell.sample) {
      onOpenSampleDetails(cell.sample);
    } else {
      if (permissions.canRegisterSample) {
        registerInSlot(cell.position);
      }
    }
  };

  const boxes = allNodes.filter(n => n.type === 'box');
  const activeBox = allNodes.find(n => n._id === selectedBoxId);
  const pathParts = (activeBox?.path || '').split('>').map(p => p.trim()).filter(Boolean);

  const allCells = useMemo(
    () => (boxGridData?.grid || []).flatMap(row => row.cells || []),
    [boxGridData]
  );

  // Sample types present in this box, for the legend
  const typesInBox = useMemo(() => {
    const counts = {};
    allCells.forEach(c => {
      if (c.isOccupied && c.sample?.type) counts[c.sample.type] = (counts[c.sample.type] || 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [allCells]);

  const selectedCell = selectedPosition ? allCells.find(c => c.position === selectedPosition) : null;
  const inspectedCell = hoveredCell || selectedCell;

  const dims = boxGridData?.dimensions;
  const occupancyPct = dims?.totalSlots ? Math.round((dims.occupiedSlots / dims.totalSlots) * 100) : 0;

  /* ---------- Location tree (2D mode) ---------- */
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [locationsOpen, setLocationsOpen] = useState(false); // below lg only

  // parentId → children, in the order the server returns them.
  // Nodes whose parent is missing are shown at the top level so nothing disappears.
  const childrenByParent = useMemo(() => {
    const ids = new Set(allNodes.map(n => n._id));
    const map = new Map();
    allNodes.forEach(n => {
      const key = n.parentId && ids.has(n.parentId) ? n.parentId : TREE_ROOT;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(n);
    });
    return map;
  }, [allNodes]);

  // Stored-sample count per node, from the counts the tree endpoint already returns
  const sampleCountById = useMemo(() => {
    const counts = new Map();
    const walk = (nodes) => nodes.forEach(n => {
      counts.set(n._id, n.sampleCount || 0);
      if (n.children?.length) walk(n.children);
    });
    walk(treeData);
    return counts;
  }, [treeData]);

  // Open every ancestor of the selected box
  useEffect(() => {
    if (!selectedBoxId) return;
    const byId = new Map(allNodes.map(n => [n._id, n]));
    const ancestors = [];
    let cur = byId.get(selectedBoxId);
    while (cur?.parentId && byId.has(cur.parentId) && !ancestors.includes(cur.parentId)) {
      ancestors.push(cur.parentId);
      cur = byId.get(cur.parentId);
    }
    setExpandedIds(prev => {
      if (ancestors.every(id => prev.has(id))) return prev;
      const next = new Set(prev);
      ancestors.forEach(id => next.add(id));
      return next;
    });
  }, [selectedBoxId, allNodes]);

  const toggleExpanded = (id) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Used / total for a box. The open box uses the live grid; others use the tree counts.
  const boxUsage = (box) => {
    if (box._id === selectedBoxId && dims && !loadingBox) {
      return { used: dims.occupiedSlots, total: dims.totalSlots };
    }
    const total = box.capacity || (box.gridRows && box.gridCols ? box.gridRows * box.gridCols : null);
    return { used: sampleCountById.has(box._id) ? sampleCountById.get(box._id) : null, total };
  };

  const renderTree = (parentKey, depth) => {
    const kids = childrenByParent.get(parentKey) || [];
    if (kids.length === 0) return null;
    return (
      <ul className="space-y-0.5">
        {kids.map(node => {
          const Icon = TYPE_ICON[node.type] || FolderTree;
          const pad = { paddingLeft: 8 + depth * TREE_INDENT };

          if (node.type === 'box') {
            const selected = node._id === selectedBoxId;
            const { used, total } = boxUsage(node);
            return (
              <li key={node._id}>
                <button
                  type="button"
                  onClick={() => setSelectedBoxId(node._id)}
                  aria-current={selected ? 'true' : undefined}
                  title={node.path || node.name}
                  style={pad}
                  className={`w-full h-8 pr-2 flex items-center gap-1.5 rounded-md text-left text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70 ${
                    selected ? 'bg-brand-50 text-brand-700 font-medium' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <span className="w-3.5 flex-shrink-0" aria-hidden="true" />
                  <Icon className={`w-3.5 h-3.5 flex-shrink-0 ${selected ? 'text-brand-600' : 'text-slate-400'}`} aria-hidden="true" />
                  <span className="truncate flex-1 min-w-0">{node.name}</span>
                  {total ? (
                    <span className={`text-[11px] tabular-nums flex-shrink-0 ${selected ? 'text-brand-600' : 'text-slate-400'}`}>
                      {used !== null ? `${used}/${total}` : total}
                      <span className="sr-only">{used !== null ? ' slots used' : ' slots'}</span>
                    </span>
                  ) : null}
                </button>
              </li>
            );
          }

          const hasKids = (childrenByParent.get(node._id) || []).length > 0;
          const open = expandedIds.has(node._id);
          const rowCls = 'w-full h-8 pr-2 flex items-center gap-1.5 rounded-md text-left text-[13px]';
          return (
            <li key={node._id}>
              {hasKids ? (
                <button
                  type="button"
                  onClick={() => toggleExpanded(node._id)}
                  aria-expanded={open}
                  title={node.name}
                  style={pad}
                  className={`${rowCls} text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70`}
                >
                  <ChevronRight
                    className={`w-3.5 h-3.5 flex-shrink-0 text-slate-400 transition-transform duration-150 ${open ? 'rotate-90' : ''}`}
                    aria-hidden="true"
                  />
                  <Icon className="w-3.5 h-3.5 flex-shrink-0 text-slate-400" aria-hidden="true" />
                  <span className="truncate flex-1 min-w-0">{node.name}</span>
                </button>
              ) : (
                <div style={pad} className={`${rowCls} text-slate-400`} title={node.name}>
                  <span className="w-3.5 flex-shrink-0" aria-hidden="true" />
                  <Icon className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                  <span className="truncate flex-1 min-w-0">{node.name}</span>
                </div>
              )}
              {hasKids && open && renderTree(node._id, depth + 1)}
            </li>
          );
        })}
      </ul>
    );
  };

  return (
    <Page>
      <PageHeader
        title="Storage map"
        description="Room, freezer, shelf, rack and box. Pick a box to see its slots."
        actions={
          <>
            <SegmentedControl
              ariaLabel="Storage view"
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: '3d', label: '3D', icon: Cuboid },
                { value: '2d', label: '2D', icon: LayoutGrid },
              ]}
            />
            {permissions.canManageStorage && (
              <Button variant="primary" icon={Plus} onClick={onOpenAddStorageNode}>
                Add storage
              </Button>
            )}
          </>
        }
      />

      {loading ? (
        <Card padding="none">
          <LoadingState label="Loading storage…" />
        </Card>
      ) : boxes.length === 0 ? (
        <Card padding="none">
          <EmptyState
            icon={Box}
            title="No boxes yet"
            description="Add a room, freezer, shelf, rack and box to start placing samples."
            action={
              permissions.canManageStorage && (
                <Button icon={Plus} onClick={onOpenAddStorageNode}>Add storage</Button>
              )
            }
          />
        </Card>
      ) : viewMode === '3d' ? (
        <>
          {/* Location + box selector (3D view) */}
          <Card padding="sm" className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <nav aria-label="Storage path" className="min-w-0">
                <ol className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[13px] text-slate-500">
                  {pathParts.map((part, i) => {
                    const last = i === pathParts.length - 1;
                    return (
                      <li key={`${part}-${i}`} className="flex items-center gap-1 min-w-0">
                        {i > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-300 flex-shrink-0" aria-hidden="true" />}
                        <span
                          className={last ? 'font-medium text-slate-900' : ''}
                          aria-current={last ? 'location' : undefined}
                        >
                          {part}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </nav>
              {activeBox && (
                <div className="flex flex-wrap items-center gap-1.5 flex-shrink-0">
                  <Badge tone="info" icon={Thermometer}>{activeBox.temperature || '-80°C'}</Badge>
                  <Badge tone="neutral">
                    {activeBox.gridRows || 9}×{activeBox.gridCols || 9} · {activeBox.capacity || 81} slots
                  </Badge>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
              <span className="text-xs text-slate-500 flex-shrink-0">Box</span>
              <FilterChips
                ariaLabel="Select box"
                className="pb-0.5 min-w-0"
                value={selectedBoxId}
                onChange={setSelectedBoxId}
                options={boxes.map(b => ({ value: b._id, label: b.name }))}
              />
            </div>
          </Card>

            <Suspense fallback={<Card padding="none"><LoadingState label="Loading 3D view…" /></Card>}>
              <StorageExplorer3D
                className="h-[560px] lg:h-[640px]"
                selectedBoxId={selectedBoxId}
                onSelectBox={setSelectedBoxId}
                onOpenSample={onOpenSampleDetails}
              />
            </Suspense>
        </>
      ) : (
          /* 2D: location tree | slot grid | slot inspector */
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_300px]">
            {/* Location tree: left pane on lg, collapsible card above the grid below lg */}
            <Card padding="none" className="min-w-0 lg:col-start-1 lg:row-start-1 lg:row-span-2 xl:row-span-1">
              <button
                type="button"
                onClick={() => setLocationsOpen(o => !o)}
                aria-expanded={locationsOpen}
                aria-controls="storage-location-tree"
                className="lg:hidden w-full flex items-center justify-between gap-3 px-4 py-3 text-left rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <FolderTree className="w-4 h-4 text-slate-400 flex-shrink-0" aria-hidden="true" />
                  <span className="text-[13px] font-semibold text-slate-900 flex-shrink-0">Locations</span>
                  {activeBox && <span className="text-xs text-slate-500 truncate">{activeBox.name}</span>}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 flex-shrink-0 transition-transform duration-150 ${locationsOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
              <div className="hidden lg:flex items-center gap-2 px-4 py-3 border-b border-slate-100">
                <FolderTree className="w-4 h-4 text-slate-400" aria-hidden="true" />
                <h3 className="text-[13px] font-semibold text-slate-900">Locations</h3>
              </div>
              <nav
                id="storage-location-tree"
                aria-label="Storage locations"
                className={`${locationsOpen ? 'block border-t border-slate-100' : 'hidden'} lg:block lg:border-t-0 p-2 max-h-[60vh] lg:max-h-[calc(100vh-16rem)] overflow-y-auto`}
              >
                {renderTree(TREE_ROOT, 0) || (
                  <p className="px-2 py-4 text-[13px] text-slate-500">No locations yet.</p>
                )}
              </nav>
            </Card>

            {/* Slot grid */}
            <Card padding="none" className="min-w-0 flex flex-col lg:col-start-2 lg:row-start-1">
              <CardHeader
                title={activeBox?.name || 'Box'}
                icon={LayoutGrid}
                description={pathParts.length > 1 ? pathParts.slice(0, -1).join(' › ') : undefined}
                actions={
                  <div className="flex items-center gap-3">
                    {activeBox && <Badge tone="info" icon={Thermometer}>{activeBox.temperature || '-80°C'}</Badge>}
                    {dims && (
                      <div className="text-right">
                        <div className="text-[13px] text-slate-900 tabular-nums">
                          <span className="font-semibold">{dims.occupiedSlots}</span>
                          <span className="text-slate-500"> / {dims.totalSlots} slots</span>
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums">{occupancyPct}% full</div>
                      </div>
                    )}
                  </div>
                }
              />

              <div className="p-5 flex-1">
                <p className="mb-4 text-xs text-slate-500">
                  {permissions.canRegisterSample
                    ? 'Click a filled slot to open the sample, or an empty slot to store a new one.'
                    : 'Click a filled slot to open the sample.'}
                </p>
                {loadingBox ? (
                  <LoadingState label="Loading slots…" />
                ) : !boxGridData ? (
                  <EmptyState compact icon={LayoutGrid} title="No slot data" description="This box has no grid to show." />
                ) : (
                  <div className="overflow-x-auto pb-2 -mx-1 px-1 pt-1">
                    <div className="inline-block min-w-full">
                      {/* Column numbers */}
                      <div className="flex items-center mb-1.5 pl-6 sm:pl-[30px] gap-1 sm:gap-1.5">
                        {Array.from({ length: dims?.cols || 9 }, (_, i) => (
                          <div
                            key={i}
                            className="w-7 h-5 sm:w-9 flex items-center justify-center text-[10px] sm:text-[11px] text-slate-400 font-mono"
                          >
                            {i + 1}
                          </div>
                        ))}
                      </div>

                      <div className="space-y-1 sm:space-y-1.5">
                        {boxGridData.grid.map((row) => (
                          <div key={row.rowName} className="flex items-center gap-1 sm:gap-1.5">
                            <div className="w-5 sm:w-6 flex items-center justify-center text-[11px] text-slate-400 font-mono flex-shrink-0">
                              {row.rowName}
                            </div>

                            {row.cells.map((cell) => {
                              const isOccupied = cell.isOccupied;
                              const sample = cell.sample;
                              const isSelected = selectedPosition === cell.position;
                              const canStore = !isOccupied && permissions.canRegisterSample;

                              const stateCls = isOccupied
                                ? `${sampleTypeSwatch(sample?.type)} text-white hover:opacity-90 cursor-pointer`
                                : canStore
                                  ? 'bg-slate-50 text-slate-400 border border-slate-200 hover:border-slate-300 hover:text-slate-600 cursor-pointer'
                                  : 'bg-slate-50 text-slate-400 border border-slate-200 cursor-default';

                              return (
                                <button
                                  key={cell.position}
                                  type="button"
                                  onClick={() => handleCellClick(cell)}
                                  onMouseEnter={() => setHoveredCell(cell)}
                                  onMouseLeave={() => setHoveredCell(null)}
                                  onFocus={() => setHoveredCell(cell)}
                                  onBlur={() => setHoveredCell(null)}
                                  title={isOccupied ? `${sample.sampleId}: ${sample.name}` : `Empty slot ${cell.position}`}
                                  aria-label={isOccupied ? `${cell.position}, ${sample.sampleId}, ${sample.name}` : `${cell.position}, empty`}
                                  aria-pressed={isSelected}
                                  className={`w-7 h-7 sm:w-9 sm:h-9 rounded-md flex items-center justify-center font-mono text-[10px] sm:text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70 ${stateCls} ${
                                    isSelected ? 'ring-2 ring-brand-500 ring-offset-2 ring-offset-surface' : ''
                                  }`}
                                >
                                  {cell.position}
                                </button>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Legend: types present in this box */}
              {boxGridData && !loadingBox && (
                <div className="px-5 py-3.5 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600">
                  {typesInBox.map(([t, count]) => (
                    <span key={t} className="inline-flex items-center gap-1.5">
                      <span className={`w-2.5 h-2.5 rounded-sm ${sampleTypeSwatch(t)}`} aria-hidden="true" />
                      {t}
                      <span className="text-slate-400 tabular-nums">{count}</span>
                    </span>
                  ))}
                  <span className="inline-flex items-center gap-1.5 text-slate-500">
                    <span className="w-2.5 h-2.5 rounded-sm bg-slate-50 border border-slate-300" aria-hidden="true" />
                    Empty
                  </span>
                </div>
              )}
            </Card>

            {/* Slot inspector: right pane on xl, below the grid otherwise */}
            <div className="min-w-0 lg:col-start-2 lg:row-start-2 xl:col-start-3 xl:row-start-1">
              <Card padding="none">
                <CardHeader
                  title="Slot inspector"
                  icon={Info}
                  actions={
                    inspectedCell ? (
                      <Badge tone="neutral" className="font-mono">{inspectedCell.position}</Badge>
                    ) : null
                  }
                />
                <div className="p-5">
                  {inspectedCell && inspectedCell.isOccupied ? (
                    <div className="space-y-4">
                      <div>
                        <p className="font-mono text-[13px] font-semibold text-slate-900">{inspectedCell.sample.sampleId}</p>
                        <p className="text-sm text-slate-700 mt-0.5">{inspectedCell.sample.name}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <Badge tone={sampleTypeTone(inspectedCell.sample.type)}>{inspectedCell.sample.type}</Badge>
                          <span className="text-xs text-slate-500">
                            {inspectedCell.sample.quantity} {inspectedCell.sample.unit}
                          </span>
                        </div>
                      </div>

                      <dl className="grid grid-cols-2 gap-3">
                        <DataItem label="Registered by">{inspectedCell.sample.registeredBy}</DataItem>
                        <DataItem label="Stored">{formatDate(inspectedCell.sample.createdAt)}</DataItem>
                      </dl>

                      <Button
                        fullWidth
                        iconRight={ChevronRight}
                        onClick={() => onOpenSampleDetails(inspectedCell.sample)}
                      >
                        View sample
                      </Button>
                    </div>
                  ) : inspectedCell && !inspectedCell.isOccupied ? (
                    <EmptyState
                      compact
                      icon={Box}
                      title={`Slot ${inspectedCell.position} is empty`}
                      description="Available for a new sample."
                      action={
                        permissions.canRegisterSample && (
                          <Button size="sm" icon={Plus} onClick={() => registerInSlot(inspectedCell.position)}>
                            Store sample here
                          </Button>
                        )
                      }
                    />
                  ) : (
                    <p className="text-[13px] text-slate-500 text-center py-6">
                      Hover over or select a slot to see what is stored there.
                    </p>
                  )}
                </div>
              </Card>
            </div>
          </div>
      )}
    </Page>
  );
}
