import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import {
  QrCode,
  Camera,
  CameraOff,
  Search,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../../services/api';
import { parseScannedCode } from '../../lib/router';
import { Modal, Button, Field, Input, Select, Badge, Alert } from '../ui';

// Decorative 3D tube beside the scanner. three.js is only downloaded when the
// modal opens on a screen wide enough to show it and WebGL is available.
const ScannerTube3D = lazy(() => import('../three/ScannerTube3D'));
const SM_QUERY = '(min-width: 640px)';

let webglSupport = null;
function canUseWebGL() {
  if (webglSupport === null) {
    try {
      const c = document.createElement('canvas');
      webglSupport = Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch {
      webglSupport = false;
    }
  }
  return webglSupport;
}

export default function QRScannerModal({ isOpen, onClose, onSampleFound }) {
  const [manualId, setManualId] = useState('');
  const [samples, setSamples] = useState([]);
  const [selectedDemoId, setSelectedDemoId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [scanSuccess, setScanSuccess] = useState(false);
  const [scannedSample, setScannedSample] = useState(null);

  // Video / camera state
  const [isCameraActive, setIsCameraActive] = useState(false);
  const videoRef = useRef(null);
  // Keep the stream itself so it can be stopped even after the <video> unmounts
  const streamRef = useRef(null);

  // Show the 3D tube on sm screens and up, only when WebGL works
  const [isWide, setIsWide] = useState(() => window.matchMedia?.(SM_QUERY).matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.(SM_QUERY);
    if (!mq) return undefined;
    const on = (e) => setIsWide(e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const showTube3D = isOpen && isWide && canUseWebGL();

  useEffect(() => {
    if (isOpen) {
      loadSamplesList();
      setError('');
      setManualId('');
      setScanSuccess(false);
      setScannedSample(null);
    } else {
      stopCamera();
    }
  }, [isOpen]);

  // Release the camera if the component unmounts while it is running
  useEffect(() => () => stopCamera(), []);

  const loadSamplesList = async () => {
    try {
      const data = await api.getSamples();
      setSamples(data);
      if (data.length > 0) {
        setSelectedDemoId(data[0].sampleId);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleStartCamera = async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
        setIsCameraActive(true);
      }
    } catch (err) {
      setError('Camera access is blocked or not available in this browser. Use the simulator or type the sample ID instead.');
      setIsCameraActive(false);
    }
  };

  const stopCamera = () => {
    const stream = streamRef.current || videoRef.current?.srcObject;
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  };

  const handleExecuteScan = async (targetId) => {
    // Accepts the QR link (…/samples/LAB-…), older QR formats, or a typed ID
    const idToLookup = parseScannedCode(targetId || manualId);
    if (!idToLookup) {
      setError('Enter a sample ID or paste a sample link.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const sample = await api.lookupBySampleId(idToLookup);
      setScanSuccess(true);
      setScannedSample(sample);

      // Brief pause so the confirmation is visible, then open the sample
      setTimeout(() => {
        onSampleFound(sample);
        onClose();
      }, 1000);
    } catch (err) {
      setError(`No sample with ID "${idToLookup}" was found. Check the label and try again.`);
    } finally {
      setLoading(false);
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (loading || !manualId.trim()) return;
    handleExecuteScan(manualId);
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      size="lg"
      icon={QrCode}
      title="Scan sample"
      description="Scan a tube or box label to open the sample."
    >
      <div className="space-y-4">
        {error && (
          <Alert tone="danger" icon={AlertCircle}>{error}</Alert>
        )}

        <div className="flex gap-5 items-start">
          {showTube3D && (
            <div className="relative w-28 h-40 flex-shrink-0" aria-hidden="true">
              <Suspense fallback={null}>
                <ScannerTube3D className="absolute inset-0" found={scanSuccess && Boolean(scannedSample)} sample={scannedSample} />
              </Suspense>
            </div>
          )}
          <div className="flex-1 min-w-0">
            {scanSuccess && scannedSample ? (
              <div className="py-8 px-6 rounded-xl bg-emerald-50 border border-emerald-200 text-center animate-scale-in">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" aria-hidden="true" />
                <h3 className="mt-3 text-base font-semibold text-emerald-800">Sample found</h3>
                <p className="mt-1 font-mono text-sm font-medium text-slate-900">{scannedSample.sampleId}</p>
                <p className="text-[13px] text-slate-600">{scannedSample.name}</p>
                <p className="mt-2 text-xs text-slate-500">Opening sample…</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
                {/* Camera viewfinder */}
                <div className="space-y-3">
                  <div className="relative h-48 w-full rounded-xl bg-ink-950 flex items-center justify-center overflow-hidden">
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className={`w-full h-full object-cover ${isCameraActive ? '' : 'hidden'}`}
                    />
                    {!isCameraActive && (
                      <div className="text-center p-3">
                        <QrCode className="w-8 h-8 text-ink-500 mx-auto mb-2" aria-hidden="true" />
                        <p className="text-[13px] font-medium text-ink-100">Camera off</p>
                        <p className="text-xs text-ink-400 mt-0.5">Start the camera and point it at a label</p>
                      </div>
                    )}

                    {/* Scanning line */}
                    {isCameraActive && (
                      <div className="absolute inset-x-8 h-px bg-brand-400/80 animate-laser pointer-events-none" aria-hidden="true" />
                    )}

                    {/* Corner brackets */}
                    <div className="absolute inset-5 pointer-events-none" aria-hidden="true">
                      <span className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-ink-200/80 rounded-tl-md" />
                      <span className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-ink-200/80 rounded-tr-md" />
                      <span className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-ink-200/80 rounded-bl-md" />
                      <span className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-ink-200/80 rounded-br-md" />
                    </div>
                  </div>

                  <div className="flex justify-center">
                    {!isCameraActive ? (
                      <Button icon={Camera} onClick={handleStartCamera}>
                        Start camera
                      </Button>
                    ) : (
                      <Button icon={CameraOff} onClick={stopCamera}>
                        Stop camera
                      </Button>
                    )}
                  </div>
                </div>

                {/* Simulator and manual lookup */}
                <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="space-y-2">
                    <Field
                      label="Simulate a scan"
                      labelAction={<Badge tone="neutral" size="sm">Demo</Badge>}
                    >
                      <Select
                        value={selectedDemoId}
                        onChange={(e) => setSelectedDemoId(e.target.value)}
                        className="font-mono"
                      >
                        {samples.map(s => (
                          <option key={s._id} value={s.sampleId}>
                            {s.sampleId} — {s.name} ({s.type})
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Button
                      fullWidth
                      icon={QrCode}
                      onClick={() => handleExecuteScan(selectedDemoId)}
                      disabled={loading || !selectedDemoId}
                    >
                      {loading ? 'Scanning…' : 'Simulate scan'}
                    </Button>
                  </div>

                  <div className="h-px bg-slate-200" />

                  <form onSubmit={handleManualSubmit} className="space-y-2">
                    <Field label="Or enter a sample ID" hint="Type an ID, or paste the link from a sample QR code.">
                      <Input
                        type="text"
                        icon={Search}
                        value={manualId}
                        onChange={(e) => setManualId(e.target.value)}
                        placeholder="e.g. LAB-2026-0001"
                        className="font-mono uppercase"
                        autoComplete="off"
                      />
                    </Field>
                    <Button
                      type="submit"
                      variant="primary"
                      fullWidth
                      loading={loading}
                      disabled={!manualId.trim()}
                    >
                      Look up
                    </Button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
