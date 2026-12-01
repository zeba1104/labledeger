import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useRoute } from './lib/router';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { FeedbackProvider } from './components/ui/Feedback';
import { api } from './services/api';
import Navbar from './components/layout/Navbar';
import Sidebar from './components/layout/Sidebar';
import Dashboard from './components/dashboard/Dashboard';
import SamplesList from './components/samples/SamplesList';
import SampleDetailsModal from './components/samples/SampleDetailsModal';
import SampleFormModal from './components/samples/SampleFormModal';
import StorageMap from './components/storage/StorageMap';
import StorageNodeModal from './components/storage/StorageNodeModal';
import QRScannerModal from './components/qr/QRScannerModal';
import PrintLabelSheetModal from './components/qr/PrintLabelSheetModal';
import TransferLogView from './components/transfers/TransferLogView';
import ExperimentNotesView from './components/experiments/ExperimentNotesView';
import AuditHistoryView from './components/audit/AuditHistoryView';
import TeamManagement from './components/team/TeamManagement';
import LabSettings from './components/settings/LabSettings';
import OnboardingScreen from './components/OnboardingScreen';
import SignInPage from './components/auth/SignInPage';
import ChemicalMixingLoader from './components/common/ChemicalMixingLoader';
import CommandPalette from './components/layout/CommandPalette';

function MainApp() {
  const { user, loading, showOnboarding, setShowOnboarding } = useAuth();
  
  // Navigation & UI state
  // The URL is the source of truth for which view is shown (see lib/router.js)
  const [route, navigate] = useRoute();
  const activeView = route.view;                                   // what the main area renders
  const navView = route.view === 'sample' ? 'samples' : route.view; // what the sidebar highlights
  const setActiveView = (view) => navigate(view);
  // Stable object for the full-page sample view (a new object each render would refetch forever)
  const routeSample = useMemo(
    () => (route.view === 'sample' ? { sampleId: route.params.sampleId, _id: route.params.sampleId } : null),
    [route.view, route.params.sampleId]
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('labledger_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleSidebar = () => {
    setIsSidebarCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem('labledger_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  };

  // Modals state
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [isQRScannerOpen, setIsQRScannerOpen] = useState(false);
  const [isSampleFormOpen, setIsSampleFormOpen] = useState(false);
  const [sampleToEdit, setSampleToEdit] = useState(null);
  const [selectedSampleDetails, setSelectedSampleDetails] = useState(null);
  // The list the user was browsing when they opened a sample (for Previous / Next)
  const [sampleBrowseList, setSampleBrowseList] = useState([]);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [printSheetSamples, setPrintSheetSamples] = useState([]);
  const [isPrintSheetOpen, setIsPrintSheetOpen] = useState(false);
  const [isAddStorageNodeOpen, setIsAddStorageNodeOpen] = useState(false);
  // Possible parents for a new storage element (rooms, freezers, shelves, racks).
  // Kept in state so the array identity is stable between renders.
  const [storageParents, setStorageParents] = useState([]);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [preselectedTransferSample, setPreselectedTransferSample] = useState(null);
  const [slotPrefill, setSlotPrefill] = useState(null);

  // Key refresh trigger
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!isAddStorageNodeOpen) return;
    let cancelled = false;
    api.getStorageTree()
      .then((data) => {
        if (!cancelled) setStorageParents((data?.allNodes || []).filter((n) => n.type !== 'box'));
      })
      .catch(() => { if (!cancelled) setStorageParents([]); });
    return () => { cancelled = true; };
  }, [isAddStorageNodeOpen]);

  // Escape / focus handling for every dialog lives in components/ui/Modal.jsx

  // After signing in (or out), the next signed-out visit starts on the landing page
  // Signing in keeps the current URL (so a shared sample link opens after login);
  // signing out goes back to the start page.
  const prevUserRef = useRef(user);
  useEffect(() => {
    setIsLoginOpen(false);
    setIsPaletteOpen(false);
    if (prevUserRef.current && !user) navigate('dashboard', {}, { replace: true });
    prevUserRef.current = user;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Ctrl/Cmd + K toggles the command palette (signed-in workspace only)
  useEffect(() => {
    if (!user || showOnboarding) return undefined;
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [user, showOnboarding]);

  // Open a sample in the side panel; `list` enables Previous / Next
  const openSampleDetails = (sample, opts) => {
    setSampleBrowseList(Array.isArray(opts?.list) ? opts.list : []);
    setSelectedSampleDetails(sample);
  };

  // Handlers
  const handleOpenNewSample = () => {
    setSampleToEdit(null);
    setSlotPrefill(null);
    setIsSampleFormOpen(true);
  };

  const handleOpenEditSample = (sample) => {
    setSampleToEdit(sample);
    setSlotPrefill(null);
    setIsSampleFormOpen(true);
  };

  const handleRegisterInSlot = (slotInfo) => {
    setSampleToEdit(null);
    setSlotPrefill(slotInfo);
    setIsSampleFormOpen(true);
  };

  const handleOpenTransferModal = (sample) => {
    setPreselectedTransferSample(sample);
    setIsTransferModalOpen(true);
    // The transfer form lives inside the Transfer log view, so switch to it;
    // otherwise "Move sample" from the registry or sample window shows nothing.
    setActiveView('transfers');
  };

  const handleOpenPrintSheet = (samples) => {
    setPrintSheetSamples(samples);
    setIsPrintSheetOpen(true);
  };

  const handleSampleFoundFromScanner = (sample) => {
    openSampleDetails(sample);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas flex flex-col items-center justify-center p-4">
        <ChemicalMixingLoader
          text="Loading LabLedger…"
          subtext="Checking your session"
          size="lg"
        />
      </div>
    );
  }

  // Signed out (or viewing the product tour): landing page, or the dedicated sign-in page
  if (!user || showOnboarding) {
    if (!user && isLoginOpen) {
      return <SignInPage onBack={() => setIsLoginOpen(false)} />;
    }
    return <OnboardingScreen onOpenLogin={() => setIsLoginOpen(true)} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col antialiased">
      {/* Top Navigation */}
      <Navbar
        onOpenQRScanner={() => setIsQRScannerOpen(true)}
        onOpenNewSample={handleOpenNewSample}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        activeView={navView}
        setActiveView={setActiveView}
        onOpenPalette={() => setIsPaletteOpen(true)}
      />

      <CommandPalette
        open={isPaletteOpen}
        onClose={() => setIsPaletteOpen(false)}
        onNavigate={(view) => setActiveView(view)}
        onOpenSample={(sample) => openSampleDetails(sample)}
        onNewSample={handleOpenNewSample}
        onScan={() => setIsQRScannerOpen(true)}
        onNewTransfer={() => handleOpenTransferModal(null)}
      />

      {/* Main Body */}
      <div className="flex-1 flex">
        {/* Sidebar (Fixed on the left) */}
        <Sidebar
          activeView={navView}
          setActiveView={(view) => {
            if (view === 'scanner') {
              setIsQRScannerOpen(true);
            } else {
              setActiveView(view);
            }
          }}
          mobileOpen={mobileOpen}
          setMobileOpen={setMobileOpen}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={handleToggleSidebar}
        />

        {/* Viewport Content - offset dynamically so the fixed sidebar never overlaps */}
        <main className={`flex-1 transition-all duration-[var(--dur-base)] ease-[var(--ease-standard)] ${isSidebarCollapsed ? 'lg:ml-[72px]' : 'lg:ml-[232px]'} min-w-0`}>
          <div key={`${route.view}:${route.params.sampleId || ''}`} className="animate-page-enter">
          {activeView === 'dashboard' && (
            <Dashboard
              key={refreshKey}
              setActiveView={setActiveView}
              onOpenNewSample={handleOpenNewSample}
              onOpenQRScanner={() => setIsQRScannerOpen(true)}
              onOpenSampleDetails={openSampleDetails}
            />
          )}

          {activeView === 'samples' && (
            <SamplesList
              key={refreshKey}
              onOpenNewSample={handleOpenNewSample}
              onOpenSampleDetails={openSampleDetails}
              onOpenEditSample={handleOpenEditSample}
              onOpenPrintSheet={handleOpenPrintSheet}
              onOpenTransferModal={handleOpenTransferModal}
              globalSearch={globalSearch}
            />
          )}

          {activeView === 'storage' && (
            <StorageMap
              key={refreshKey}
              onOpenSampleDetails={openSampleDetails}
              onRegisterInSlot={handleRegisterInSlot}
              onOpenAddStorageNode={() => setIsAddStorageNodeOpen(true)}
            />
          )}

          {activeView === 'transfers' && (
            <TransferLogView
              key={refreshKey}
              onOpenSampleDetails={openSampleDetails}
              isModalOpen={isTransferModalOpen}
              setIsModalOpen={setIsTransferModalOpen}
              preselectedSample={preselectedTransferSample}
            />
          )}

          {activeView === 'experiments' && (
            <ExperimentNotesView
              key={refreshKey}
              onOpenSampleDetails={openSampleDetails}
            />
          )}

          {activeView === 'audit' && (
            <AuditHistoryView
              key={refreshKey}
            />
          )}

          {activeView === 'team' && (
            <TeamManagement
              key={refreshKey}
            />
          )}

          {activeView === 'sample' && routeSample && (
            <SampleDetailsModal
              mode="page"
              sample={routeSample}
              onBack={() => navigate('samples')}
              onOpenTransfer={handleOpenTransferModal}
              onOpenPrintSheet={handleOpenPrintSheet}
            />
          )}

          {activeView === 'settings' && (
            <LabSettings
              key={refreshKey}
            />
          )}
          </div>
        </main>
      </div>

      {/* Global Modals */}
      <SampleDetailsModal
        sample={selectedSampleDetails}
        onClose={() => setSelectedSampleDetails(null)}
        onOpenTransfer={(sample) => {
          setSelectedSampleDetails(null);
          handleOpenTransferModal(sample);
        }}
        onOpenPrintSheet={handleOpenPrintSheet}
        list={sampleBrowseList}
        onNavigate={(sample) => setSelectedSampleDetails(sample)}
        onOpenFullPage={(sample) => {
          setSelectedSampleDetails(null);
          navigate('sample', { sampleId: sample.sampleId });
        }}
      />

      <SampleFormModal
        isOpen={isSampleFormOpen}
        onClose={() => {
          setIsSampleFormOpen(false);
          setSampleToEdit(null);
          setSlotPrefill(null);
        }}
        sampleToEdit={sampleToEdit}
        prefilledLocation={slotPrefill}
        onSampleSaved={() => setRefreshKey(k => k + 1)}
      />

      <QRScannerModal
        isOpen={isQRScannerOpen}
        onClose={() => setIsQRScannerOpen(false)}
        onSampleFound={handleSampleFoundFromScanner}
      />

      <PrintLabelSheetModal
        isOpen={isPrintSheetOpen}
        onClose={() => setIsPrintSheetOpen(false)}
        samples={printSheetSamples}
      />

      <StorageNodeModal
        isOpen={isAddStorageNodeOpen}
        onClose={() => setIsAddStorageNodeOpen(false)}
        onNodeSaved={() => setRefreshKey(k => k + 1)}
        parentNodes={storageParents}
      />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <FeedbackProvider>
        <AuthProvider>
          <MainApp />
        </AuthProvider>
      </FeedbackProvider>
    </ThemeProvider>
  );
}
