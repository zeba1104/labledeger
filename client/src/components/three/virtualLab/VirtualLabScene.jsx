/**
 * VirtualLabScene: Unified 3D Scientific Laboratory where every instrument
 * sits inside a real laboratory room and works one-by-one on click.
 */
import React, { useRef, useState } from 'react';
import { Environment, OrbitControls } from '@react-three/drei';
import {
  Activity,
  Beaker,
  Bot,
  Compass,
  Disc3,
  Microscope,
  Puzzle,
  ShieldCheck,
  Snowflake,
} from 'lucide-react';
import { Canvas3D, StudioLights } from '../core';
import ScientificLabRoom from './ScientificLabRoom';

const INSTRUMENTS = [
  { id: 'overview', label: 'Full Lab', icon: Compass, hint: 'Click any instrument or label in the 3D lab to operate it step-by-step · Drag to orbit · Right-drag to pan' },
  { id: 'freezer', label: '-80°C Freezer', icon: Snowflake, hint: 'Click the freezer door to open + release cold vapor, then click racks inside to slide out' },
  { id: 'centrifuge', label: 'Centrifuge', icon: Disc3, hint: 'Click the glass lid to open/close · Click the navy front panel to spin at 12,000 RPM' },
  { id: 'liquid', label: 'Liquid Transfer', icon: Beaker, hint: 'Click SRC-01 to lift & pour into DST-02 · Click again to return · Click again to reset' },
  { id: 'robot', label: 'Robotic Arm', icon: Bot, hint: 'Click the robotic arm station to pick & transfer ROB-01 across rack slots' },
  { id: 'hood', label: 'Fume Hood', icon: ShieldCheck, hint: 'Click the glass sash to raise/lower the biosafety cabinet & toggle airflow' },
  { id: 'assembly', label: 'Vial Assembly', icon: Puzzle, hint: 'Click step-by-step (1→2→3→4) to assemble Glass Body, Label, O-Ring & Red Cap' },
  { id: 'vortex', label: 'Vortex Mixer', icon: Activity, hint: 'Click the vortex mixer to spin & agitate VTX-09 at 2,800 RPM' },
  { id: 'microscope', label: 'Microscope', icon: Microscope, hint: 'Click the microscope stage to dive inside the 3D DNA & cellular particle world' },
];

export default function VirtualLabScene({ className = 'w-full h-full' }) {
  const [focusTarget, setFocusTarget] = useState('overview');
  const [statusText, setStatusText] = useState(INSTRUMENTS[0].hint);
  const controlsRef = useRef();

  const selectInstrument = (id) => {
    setFocusTarget(id);
    const found = INSTRUMENTS.find((i) => i.id === id);
    if (found) setStatusText(found.hint);
  };

  return (
    <div className={`relative flex flex-col bg-slate-100 ${className}`}>
      {/* Clean Instrument Focus Bar */}
      <div className="z-10 flex items-center gap-1.5 px-3 py-2.5 border-b border-slate-200/80 bg-white/95 backdrop-blur-md overflow-x-auto no-scrollbar">
        {INSTRUMENTS.map((item) => {
          const Icon = item.icon;
          const active = item.id === focusTarget;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectInstrument(item.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                active
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Unified 3D Scientific Lab Canvas */}
      <div className="relative flex-1 min-h-[460px]">
        <Canvas3D
          frameloop="always"
          camera={{ position: [0.4, 4.7, 9.2], fov: 44, near: 0.1, far: 80 }}
          canvasProps={{ shadows: true }}
          ariaLabel="Interactive 3D Scientific Laboratory"
        >
          <StudioLights />
          <Environment preset="studio" />

          <ScientificLabRoom
            focusTarget={focusTarget}
            controlsRef={controlsRef}
            onFocusChange={setFocusTarget}
            onStatus={setStatusText}
          />

          <OrbitControls
            ref={controlsRef}
            target={[0.2, 1.4, -0.4]}
            enableDamping
            dampingFactor={0.07}
            enablePan
            minDistance={1.8}
            maxDistance={18}
            maxPolarAngle={Math.PI * 0.48}
          />
        </Canvas3D>

        {/* Live Step-by-Step Feedback Pill */}
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex justify-center">
          <div className="px-4 py-1.5 rounded-full bg-slate-900/90 text-white text-[11px] font-medium shadow-md backdrop-blur-sm text-center max-w-2xl">
            {statusText}
          </div>
        </div>
      </div>
    </div>
  );
}
