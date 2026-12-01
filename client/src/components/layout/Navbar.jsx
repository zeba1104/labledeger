import React, { useState, useEffect, useRef } from 'react';
import { 
  FlaskConical, 
  QrCode, 
  Plus, 
  LogOut, 
  ChevronDown, 
  User, 
  HelpCircle, 
  Menu, 
  X, 
  ShieldAlert,
  Sparkles,
  Search,
  Command,
  Activity,
  Layers
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import ThemeToggle from '../ui/ThemeToggle';

export default function Navbar({ 
  onOpenQRScanner, 
  onOpenNewSample, 
  mobileOpen, 
  setMobileOpen,
  activeView,
  setActiveView,
  onOpenPalette
}) {
  const { user, logout, permissions, setShowOnboarding } = useAuth();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const userButtonRef = useRef(null);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setUserMenuOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape' && userMenuOpen) {
        setUserMenuOpen(false);
        userButtonRef.current?.focus();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [userMenuOpen]);

  // Role colour = the dot only; the pill itself stays neutral to keep the bar calm.
  const rolePillConfig = {
    Admin: { dot: 'bg-brand-500' },
    Researcher: { dot: 'bg-purple-500' },
    Technician: { dot: 'bg-amber-500' },
    Viewer: { dot: 'bg-sky-500' }
  };

  const currentRoleConfig = rolePillConfig[user?.role || 'Admin'] || rolePillConfig.Admin;

  const getInitials = (name) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
  };

  return (
    <header className="glass-nav sticky top-0 z-30">
      <div className="px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Mobile Toggle & Brand */}
        <div className="flex items-center space-x-2.5 sm:space-x-3">
          <button
            id="labledger-mobile-hamburger"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 lg:hidden transition-colors"
            aria-label="Toggle navigation"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => setActiveView('dashboard')}
            className="flex items-center gap-2.5 select-none rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70"
            aria-label="LabLedger dashboard"
          >
            <span className="w-8 h-8 rounded-lg bg-brand-600 flex items-center justify-center text-white">
              <FlaskConical className="w-[18px] h-[18px]" />
            </span>
            <span className="text-left">
              <span className="block font-bold text-[17px] leading-tight text-slate-900 tracking-tight">
                LabLedger
              </span>
              <span className="text-[11px] text-slate-500 hidden sm:block leading-tight">
                Sample logbook
              </span>
            </span>
          </button>
        </div>

        {/* Middle: search button that opens the command palette (Ctrl/Cmd + K) */}
        <button
          type="button"
          onClick={onOpenPalette}
          className="hidden md:flex items-center gap-2.5 w-64 lg:w-80 h-9 px-3 rounded-lg bg-slate-100/70 hover:bg-slate-100 border border-transparent hover:border-slate-200 text-[13px] text-slate-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70"
          aria-label="Search or run a command"
          aria-keyshortcuts="Control+K Meta+K"
        >
          <Search className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
          <span className="flex-1 text-left truncate">Search or jump to…</span>
          <kbd className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-white border border-slate-200 rounded">⌘K</kbd>
        </button>

        {/* Right: Actions, Role Pill & User */}
        <div className="flex items-center space-x-1.5 sm:space-x-2.5 flex-shrink-0">
          {/* Theme switch */}
          <ThemeToggle className="mr-0.5 sm:mr-1" />

          {/* QR Code Scanner Trigger */}
          <button
            onClick={onOpenQRScanner}
            title="Scan a tube or box QR code"
            className="inline-flex items-center justify-center p-2 sm:px-3 sm:py-2 rounded-lg text-[13px] font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 transition-colors whitespace-nowrap flex-shrink-0"
          >
            <QrCode className="w-4 h-4 sm:mr-1.5 text-slate-500 flex-shrink-0" />
            <span className="hidden sm:inline whitespace-nowrap">Scan</span>
          </button>

          {/* New Sample Button */}
          {permissions.canRegisterSample && (
            <button
              onClick={onOpenNewSample}
              title="Register a new sample"
              className="inline-flex items-center justify-center p-2 sm:px-3.5 sm:py-2 rounded-lg text-[13px] font-semibold text-white bg-brand-600 hover:bg-brand-700 transition-colors whitespace-nowrap flex-shrink-0"
            >
              <Plus className="w-4 h-4 sm:mr-1 flex-shrink-0" />
              <span className="hidden md:inline whitespace-nowrap">New sample</span>
              <span className="hidden sm:inline md:hidden whitespace-nowrap">New</span>
            </button>
          )}

          {/* User Menu with Popover */}
          <div className="relative" ref={menuRef}>
            <button
              ref={userButtonRef}
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              aria-haspopup="true"
              aria-expanded={userMenuOpen}
              aria-label="Account menu"
              className="flex items-center space-x-1 p-1 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-800 font-semibold text-xs flex items-center justify-center">
                {getInitials(user?.name)}
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
            </button>

            {userMenuOpen && (
              <div className="popover-menu absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-xl shadow-lg z-50 py-2">
                <div className="px-4 py-2.5 border-b border-slate-100">
                  <p className="text-sm font-semibold text-slate-900 truncate">{user?.name}</p>
                  <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                  <p className="mt-1.5 text-xs text-slate-500 truncate flex items-center gap-1.5">
                    <span className={`inline-flex rounded-full h-1.5 w-1.5 flex-shrink-0 ${currentRoleConfig.dot}`} aria-hidden="true" />
                    <span className="font-medium text-slate-700">{user?.role}</span> · {user?.department}
                  </p>
                </div>

                <div className="py-1">
                  <button
                    onClick={() => {
                      setShowOnboarding(true);
                      setUserMenuOpen(false);
                    }}
                    className="w-full px-4 py-2 text-left text-[13px] text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 transition-colors"
                  >
                    <Sparkles className="w-4 h-4 text-slate-400" />
                    <span>Product tour</span>
                  </button>

                  <button
                    onClick={() => {
                      setActiveView('settings');
                      setUserMenuOpen(false);
                    }}
                    className="w-full px-4 py-2 text-left text-[13px] text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 transition-colors"
                  >
                    <Layers className="w-4 h-4 text-slate-400" />
                    <span>Lab settings</span>
                  </button>
                </div>

                <div className="pt-1 border-t border-slate-100">
                  <button
                    onClick={() => {
                      logout();
                      setUserMenuOpen(false);
                    }}
                    className="w-full px-4 py-2 text-left text-[13px] text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 transition-colors"
                  >
                    <LogOut className="w-4 h-4 text-slate-400" />
                    <span>Sign out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
