import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, LayoutDashboard, FlaskConical, Box, QrCode, ArrowRightLeft, FileText, History,
  Users, Settings, Plus, Moon, Sun, CornerDownLeft, User, Snowflake,
} from 'lucide-react';
import { Modal, Badge, StatusBadge, RoleBadge, Spinner } from '../ui';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { api } from '../../services/api';
import { sampleTypeTone } from '../../lib/statusStyles';

/**
 * Command palette (Ctrl/Cmd + K).
 * One box to jump to any page, run common actions, or find a sample, storage
 * location, experiment or person (server search: GET /api/search).
 * Keyboard: ↑ ↓ to move, Enter to open, Esc to close.
 */
export default function CommandPalette({ open, onClose, onNavigate, onOpenSample, onNewSample, onScan, onNewTransfer }) {
  const { permissions } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  // Fresh state each time it opens
  useEffect(() => {
    if (open) { setQuery(''); setResults(null); setActive(0); }
  }, [open]);

  // Debounced server search
  useEffect(() => {
    const q = query.trim();
    if (!open || q.length < 2) { setResults(null); setSearching(false); return undefined; }
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        setResults(await api.search(q));
      } catch {
        setResults({ samples: [], storage: [], experiments: [], people: [] });
      } finally {
        setSearching(false);
      }
    }, 180);
    return () => clearTimeout(t);
  }, [query, open]);

  const run = (fn) => () => { onClose(); fn(); };

  // Static commands (filtered by the query, and by role)
  const commands = useMemo(() => {
    const pages = [
      { id: 'p-dashboard', label: 'Dashboard', icon: LayoutDashboard, view: 'dashboard' },
      { id: 'p-samples', label: 'Sample registry', icon: FlaskConical, view: 'samples' },
      { id: 'p-storage', label: 'Storage map', icon: Box, view: 'storage' },
      { id: 'p-transfers', label: 'Transfer log', icon: ArrowRightLeft, view: 'transfers' },
      { id: 'p-experiments', label: 'Experiment notes', icon: FileText, view: 'experiments' },
      { id: 'p-audit', label: 'Audit history', icon: History, view: 'audit' },
      ...(permissions.isAdmin || permissions.isViewer ? [{ id: 'p-team', label: 'Team and roles', icon: Users, view: 'team' }] : []),
      ...(permissions.isAdmin ? [{ id: 'p-settings', label: 'Lab settings', icon: Settings, view: 'settings' }] : []),
    ].map((p) => ({ ...p, group: 'Go to', action: run(() => onNavigate(p.view)) }));

    const actions = [
      ...(permissions.canRegisterSample ? [{ id: 'a-new', label: 'New sample', icon: Plus, action: run(onNewSample) }] : []),
      { id: 'a-scan', label: 'Scan a QR code', icon: QrCode, action: run(onScan) },
      ...(permissions.canCreateTransfer ? [{ id: 'a-transfer', label: 'Initiate transfer', icon: ArrowRightLeft, action: run(onNewTransfer) }] : []),
      { id: 'a-theme', label: isDark ? 'Switch to light mode' : 'Switch to dark mode', icon: isDark ? Sun : Moon, action: run(() => toggleTheme()) },
    ].map((a) => ({ ...a, group: 'Actions' }));

    const q = query.trim().toLowerCase();
    const all = [...actions, ...pages];
    return q ? all.filter((c) => c.label.toLowerCase().includes(q)) : all;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, permissions, isDark]);

  // Server results as rows
  const found = useMemo(() => {
    if (!results) return [];
    return [
      ...results.samples.map((s) => ({
        id: `s-${s._id}`, group: 'Samples', icon: FlaskConical,
        label: s.name, mono: s.sampleId, meta: s.storagePath,
        badge: <StatusBadge status={s.status} size="sm" />,
        extra: <Badge tone={sampleTypeTone(s.type)} size="sm">{s.type}</Badge>,
        action: run(() => onOpenSample(s)),
      })),
      ...results.storage.map((n) => ({
        id: `n-${n._id}`, group: 'Storage', icon: n.type === 'freezer' ? Snowflake : Box,
        label: n.name, meta: n.path, extra: <Badge size="sm">{n.type}</Badge>,
        action: run(() => onNavigate('storage')),
      })),
      ...results.experiments.map((e) => ({
        id: `e-${e._id}`, group: 'Experiments', icon: FileText,
        label: e.title, meta: e.protocolName,
        action: run(() => onNavigate('experiments')),
      })),
      ...results.people.map((u) => ({
        id: `u-${u._id}`, group: 'People', icon: User,
        label: u.name, meta: u.email, extra: <RoleBadge role={u.role} size="sm" />,
        action: run(() => onNavigate(permissions.isAdmin || permissions.isViewer ? 'team' : 'dashboard')),
      })),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results, permissions]);

  // Search hits first when there is a query; commands first otherwise
  const items = query.trim().length >= 2 ? [...found, ...commands] : commands;

  useEffect(() => { setActive(0); }, [query, results]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(items.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); items[active]?.action(); }
  };

  let lastGroup = null;

  return (
    <Modal open={open} onClose={onClose} size="lg" bodyClassName="p-0" initialFocusRef={inputRef} className="sm:mt-[-12vh]">
      <div className="flex items-center gap-3 px-4 border-b border-slate-100">
        <Search className="w-4 h-4 text-slate-400 flex-shrink-0" aria-hidden="true" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Search samples, freezers, experiments, people, or type a command…"
          className="flex-1 h-14 bg-transparent text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none"
          role="combobox"
          aria-expanded="true"
          aria-controls="command-list"
          aria-activedescendant={items[active] ? `cmd-${items[active].id}` : undefined}
          aria-label="Search or run a command"
        />
        {searching && <Spinner size="sm" className="text-slate-400" />}
        <kbd className="hidden sm:inline-flex text-[11px] font-mono text-slate-400 border border-slate-200 rounded px-1.5 py-0.5">Esc</kbd>
      </div>

      <ul id="command-list" ref={listRef} role="listbox" aria-label="Results" className="max-h-[min(60vh,440px)] overflow-y-auto py-2">
        {items.length === 0 && !searching && (
          <li className="px-4 py-10 text-center text-sm text-slate-500">No matches for “{query}”.</li>
        )}
        {items.map((item, i) => {
          const header = item.group !== lastGroup ? item.group : null;
          lastGroup = item.group;
          const Icon = item.icon;
          const isActive = i === active;
          return (
            <React.Fragment key={item.id}>
              {header && <li role="presentation" className="px-4 pt-3 pb-1 text-[11px] font-medium uppercase tracking-wider text-slate-400">{header}</li>}
              <li
                id={`cmd-${item.id}`}
                role="option"
                aria-selected={isActive}
                data-index={i}
                onMouseMove={() => setActive(i)}
                onClick={item.action}
                className={`mx-2 flex items-center gap-3 rounded-lg px-3 py-2 cursor-pointer ${isActive ? 'bg-slate-100' : ''}`}
              >
                <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-slate-700' : 'text-slate-400'}`} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    {item.mono && <span className="font-mono text-xs text-slate-500 flex-shrink-0">{item.mono}</span>}
                    <span className="text-[13px] text-slate-900 truncate">{item.label}</span>
                  </div>
                  {item.meta && <div className="text-xs text-slate-500 truncate">{item.meta}</div>}
                </div>
                {item.extra}
                {item.badge}
                {isActive && <CornerDownLeft className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" aria-hidden="true" />}
              </li>
            </React.Fragment>
          );
        })}
      </ul>

      <div className="hidden sm:flex items-center gap-4 px-4 py-2.5 border-t border-slate-100 text-[11px] text-slate-500">
        <span><kbd className="font-mono">↑ ↓</kbd> to move</span>
        <span><kbd className="font-mono">Enter</kbd> to open</span>
        <span><kbd className="font-mono">Ctrl / ⌘ K</kbd> to toggle</span>
      </div>
    </Modal>
  );
}
