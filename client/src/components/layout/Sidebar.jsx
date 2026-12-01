import React, { useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  FlaskConical,
  Box,
  QrCode,
  ArrowRightLeft,
  FileText,
  History,
  Users,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Logo, Avatar, IconButton } from '../ui';

const ROLE_SUMMARY = {
  Admin: 'Full access: storage, transfers, team and settings.',
  Researcher: 'Register samples, write experiments, create transfers.',
  Technician: 'Scan, store and move samples, update quantities.',
  Viewer: 'Read-only access and audit exports.',
};

export default function Sidebar({
  activeView,
  setActiveView,
  mobileOpen,
  setMobileOpen,
  isCollapsed = false,
  onToggleCollapse
}) {
  const { permissions, user } = useAuth();
  const mobileDrawerRef = useRef(null);

  const groups = [
    {
      title: 'Samples',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'samples', label: 'Sample registry', icon: FlaskConical },
        { id: 'storage', label: 'Storage map', icon: Box },
        { id: 'scanner', label: 'QR scanner', icon: QrCode },
        { id: 'transfers', label: 'Transfer log', icon: ArrowRightLeft },
      ],
    },
    {
      title: 'Records',
      items: [
        { id: 'experiments', label: 'Experiment notes', icon: FileText },
        { id: 'audit', label: 'Audit history', icon: History },
      ],
    },
    {
      title: 'Lab',
      items: [
        ...(permissions.isAdmin || permissions.isViewer ? [{ id: 'team', label: 'Team and roles', icon: Users }] : []),
        ...(permissions.isAdmin ? [{ id: 'settings', label: 'Lab settings', icon: Settings }] : []),
      ],
    },
  ];

  const handleNav = (id) => {
    setActiveView(id);
    if (mobileOpen && setMobileOpen) {
      setMobileOpen(false);
      document.getElementById('labledger-mobile-hamburger')?.focus();
    }
  };

  const handleCloseMobile = () => {
    if (setMobileOpen) setMobileOpen(false);
    document.getElementById('labledger-mobile-hamburger')?.focus();
  };

  // Lock body scroll, trap focus and close on Escape while the mobile drawer is open
  useEffect(() => {
    if (!mobileOpen) return undefined;
    document.body.style.overflow = 'hidden';
    const root = mobileDrawerRef.current;
    root?.querySelector('button')?.focus();
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleCloseMobile();
      } else if (e.key === 'Tab' && mobileDrawerRef.current) {
        const focusable = mobileDrawerRef.current.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (focusable.length > 0) {
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mobileOpen]);

  const renderNav = (isMobile) => {
    const collapsed = isCollapsed && !isMobile;
    return groups
      .filter((g) => g.items.length > 0)
      .map((group, gi) => (
        <div key={group.title} className={gi > 0 ? 'mt-5' : ''}>
          {collapsed ? (
            gi > 0 && <div className="h-px bg-slate-100 mx-3 mb-3" />
          ) : (
            <p className="px-3 mb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400 select-none">{group.title}</p>
          )}
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <li key={item.id}>
                  <button
                    onClick={() => handleNav(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    aria-label={collapsed ? item.label : undefined}
                    className={`group relative w-full flex items-center gap-2.5 h-9 rounded-lg text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70 ${
                      collapsed ? 'justify-center px-0' : 'px-3'
                    } ${
                      isActive
                        ? 'bg-brand-50 text-brand-700 font-semibold'
                        : 'text-slate-600 font-medium hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {isActive && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-brand-600" aria-hidden="true" />}
                    <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-brand-600' : 'text-slate-400 group-hover:text-slate-600'}`} aria-hidden="true" />
                    {!collapsed && <span className="truncate">{item.label}</span>}

                    {collapsed && (
                      <span className="absolute left-full ml-3 px-2.5 py-1.5 bg-ink-900 text-white text-xs font-medium rounded-md shadow-lg pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity z-50 whitespace-nowrap">
                        {item.label}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ));
  };

  // Compact profile row; the full role description is in the tooltip
  const roleCard = (
    <div className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg" title={ROLE_SUMMARY[user?.role] || ''}>
      <Avatar name={user?.name} />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-slate-900 truncate leading-tight">{user?.name}</p>
        <p className="text-xs text-slate-500 truncate leading-tight mt-0.5">{user?.role}</p>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile drawer (< lg) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div onClick={handleCloseMobile} className="fixed inset-0 bg-ink-950/60 backdrop-blur-xs drawer-backdrop" aria-hidden="true" />
          <aside
            ref={mobileDrawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="fixed top-0 bottom-0 left-0 w-72 max-w-[85vw] bg-white shadow-2xl flex flex-col border-r border-slate-200 drawer-panel z-50"
          >
            <div className="h-16 px-4 border-b border-slate-100 flex items-center justify-between flex-shrink-0">
              <Logo />
              <IconButton icon={X} label="Close navigation" onClick={handleCloseMobile} />
            </div>
            <nav className="p-3 overflow-y-auto flex-1" aria-label="Main">{renderNav(true)}</nav>
            <div className="p-3 border-t border-slate-100 flex-shrink-0">{roleCard}</div>
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside
        aria-label="Sidebar"
        className={`hidden lg:flex fixed top-16 bottom-0 left-0 z-20 ${isCollapsed ? 'w-[72px]' : 'w-[232px]'} sidebar-container flex-col transition-all duration-[var(--dur-base)] ease-[var(--ease-standard)]`}
      >
        <nav className={`p-3 pt-5 flex-1 ${isCollapsed ? 'overflow-visible' : 'overflow-y-auto'}`} aria-label="Main">
          {renderNav(false)}
        </nav>

        <div className="p-3 border-t border-slate-100 flex-shrink-0 space-y-2">
          {!isCollapsed ? (
            roleCard
          ) : (
            <div className="relative group flex justify-center py-1" tabIndex={0} aria-label={`${user?.name}, ${user?.role}`}>
              <Avatar name={user?.name} />
              <span className="absolute left-full ml-3 px-2.5 py-1.5 bg-ink-900 text-white text-xs font-medium rounded-md shadow-lg pointer-events-none opacity-0 group-hover:opacity-100 group-focus:opacity-100 transition-opacity z-50 whitespace-nowrap">
                {user?.name} · {user?.role}
              </span>
            </div>
          )}

          {onToggleCollapse && (
            <button
              onClick={onToggleCollapse}
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="w-full flex items-center justify-center gap-2 h-8 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70"
            >
              {isCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <><PanelLeftClose className="w-4 h-4" /><span>Collapse</span></>}
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
