/**
 * ScientificLabRoom: Realistic, architectural 3D Scientific Laboratory.
 * - Uses crisp 3D CanvasTexture screens for wall telemetry & freezer LED readout (no floating HTML stickers).
 * - Proper architectural room: tiled vinyl floor, glass observation wall, overhead LED soffits,
 *   fume hood exhaust ducting, lab stools, cabinetry, and chemical-resistant epoxy benchtops.
 * - Every instrument works one-by-one on click with synced GSAP camera + OrbitControls focus.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html } from '@react-three/drei';
import gsap from 'gsap';
import TubeModel from '../TubeModel';
import { getSoftParticleTexture, LAB_COLORS } from './labUtils';

/* ---------------- CanvasTexture Screen Helpers ---------------- */
function useTelemetryTexture(telemetry) {
  const canvas = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 220;
    return c;
  }, []);
  const texture = useMemo(() => new THREE.CanvasTexture(canvas), [canvas]);

  useEffect(() => {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#070d19';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle border
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

    // Header bar
    ctx.fillStyle = '#f87171';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('LABLEDGER · LIVE LAB TELEMETRY', 24, 40);

    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('● ONLINE', 515, 40);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24, 58);
    ctx.lineTo(canvas.width - 24, 58);
    ctx.stroke();

    const rows = [
      { k: 'CRYO', v: telemetry.freezer, c: '#67e8f9', x: 24, y: 112 },
      { k: 'ROTOR', v: telemetry.centrifuge, c: '#fcd34d', x: 335, y: 112 },
      { k: 'SASH', v: telemetry.hood, c: '#6ee7b7', x: 24, y: 174 },
      { k: 'VIALS', v: telemetry.assembly, c: '#f8fafc', x: 335, y: 174 },
    ];
    rows.forEach(({ k, v, c, x, y }) => {
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 24px monospace';
      ctx.fillText(`${k}:`, x, y);
      ctx.fillStyle = c;
      ctx.fillText(v, x + 98, y);
    });

    texture.needsUpdate = true;
  }, [canvas, texture, telemetry]);

  return texture;
}

function useFreezerScreenTexture(doorOpen) {
  const canvas = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 96;
    return c;
  }, []);
  const texture = useMemo(() => new THREE.CanvasTexture(canvas), [canvas]);

  useEffect(() => {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#050b14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = doorOpen ? '#f59e0b' : '#0ea5e9';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

    ctx.fillStyle = doorOpen ? '#fcd34d' : '#67e8f9';
    ctx.font = 'bold 30px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(doorOpen ? '-76.4°C · OPEN' : '-80.0°C · LOCKED', canvas.width / 2, canvas.height / 2);
    texture.needsUpdate = true;
  }, [canvas, texture, doorOpen]);

  return texture;
}

function StationPin({ visible, label, onClick }) {
  if (!visible) return null;
  return (
    <Html position={[0, 0, 0]} center distanceFactor={11}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        className="px-2.5 py-1 rounded-full bg-white/95 hover:bg-red-600 text-slate-900 hover:text-white border border-slate-300/90 text-[10px] font-semibold shadow-md whitespace-nowrap transition-all pointer-events-auto"
      >
        {label}
      </button>
    </Html>
  );
}

/* ---------------- 1. Architectural Lab Room ---------------- */
function LabArchitecture({ telemetry }) {
  const telemetryTex = useTelemetryTexture(telemetry);

  return (
    <group>
      {/* Clean Seamless Lab Vinyl Floor + Subtle Tile Seams */}
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <boxGeometry args={[18, 0.1, 14]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.55} />
      </mesh>
      {/* Floor Tile Accent Strips */}
      {[-6, -3, 0, 3, 6].map((x) => (
        <mesh key={`fx-${x}`} position={[x, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.02, 14]} />
          <meshBasicMaterial color="#cbd5e1" />
        </mesh>
      ))}
      {[-4, -1, 2, 5].map((z) => (
        <mesh key={`fz-${z}`} position={[0, 0.002, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[18, 0.02]} />
          <meshBasicMaterial color="#cbd5e1" />
        </mesh>
      ))}

      {/* Back Wall + Baseboard */}
      <mesh position={[0, 3.2, -5.2]} receiveShadow>
        <boxGeometry args={[18, 6.5, 0.2]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.08, -5.08]}>
        <boxGeometry args={[18, 0.16, 0.04]} />
        <meshStandardMaterial color="#94a3b8" />
      </mesh>

      {/* Left Wall */}
      <mesh position={[-8.4, 3.2, 1.8]} receiveShadow>
        <boxGeometry args={[0.2, 6.5, 14]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.8} />
      </mesh>

      {/* Right Glass Observation Partition Wall */}
      <group position={[8.2, 0, 1.5]}>
        <mesh position={[0, 0.55, 0]}><boxGeometry args={[0.18, 1.1, 13]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
        <mesh position={[0, 2.6, 0]}>
          <boxGeometry args={[0.06, 2.9, 12.6]} />
          <meshPhysicalMaterial color="#bae6fd" transmission={0.82} roughness={0.08} transparent opacity={0.35} />
        </mesh>
        {[-4, -1, 2, 5].map((mz) => (
          <mesh key={mz} position={[0, 2.6, mz]}>
            <boxGeometry args={[0.12, 3.0, 0.1]} />
            <meshStandardMaterial color="#64748b" metalness={0.5} />
          </mesh>
        ))}
      </group>

      {/* LabLedger Navy & Red Wall Trim */}
      <mesh position={[0, 4.9, -5.08]}>
        <boxGeometry args={[18, 0.28, 0.04]} />
        <meshStandardMaterial color={LAB_COLORS.navy} />
      </mesh>
      <mesh position={[0, 4.72, -5.08]}>
        <boxGeometry args={[18, 0.06, 0.04]} />
        <meshStandardMaterial color={LAB_COLORS.red} />
      </mesh>

      {/* Overhead LED Light Panels */}
      {[-4.0, 0, 4.0].map((x) => (
        <group key={x} position={[x, 5.6, -1.0]}>
          <mesh><boxGeometry args={[2.8, 0.08, 0.9]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
          <mesh position={[0, -0.045, 0]}>
            <boxGeometry args={[2.55, 0.02, 0.72]} />
            <meshStandardMaterial color="#ffffff" emissive="#f8fafc" emissiveIntensity={1.2} />
          </mesh>
        </group>
      ))}

      {/* Wall-Mounted Live Telemetry Monitor (Flush 3D CanvasTexture) */}
      <group position={[0.4, 3.85, -5.04]}>
        <mesh castShadow>
          <boxGeometry args={[3.35, 1.22, 0.1]} />
          <meshStandardMaterial color={LAB_COLORS.navy} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.055]}>
          <planeGeometry args={[3.15, 1.06]} />
          <meshBasicMaterial map={telemetryTex} />
        </mesh>
      </group>

      {/* Back Wall Reagent Shelf */}
      <group position={[0.4, 2.48, -4.65]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[5.4, 0.1, 0.7]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.25} roughness={0.35} />
        </mesh>
        {[-2.1, -1.25, -0.4, 0.4, 1.25, 2.1].map((bx, i) => (
          <group key={bx} position={[bx, 0.42, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.16, 0.16, 0.68, 20]} />
              <meshPhysicalMaterial
                color={i % 3 === 0 ? '#fecaca' : i % 3 === 1 ? '#bae6fd' : '#bbf7d0'}
                roughness={0.12}
                transmission={0.55}
                transparent
                opacity={0.82}
              />
            </mesh>
            <mesh position={[0, 0.38, 0]}>
              <cylinderGeometry args={[0.1, 0.1, 0.14, 16]} />
              <meshStandardMaterial color={i % 2 === 0 ? LAB_COLORS.navy : LAB_COLORS.red} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Main Center & Right Epoxy Laboratory Benches */}
      <group position={[0.8, 0, -1.2]}>
        <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
          <boxGeometry args={[9.4, 0.88, 2.3]} />
          <meshStandardMaterial color={LAB_COLORS.white} roughness={0.4} />
        </mesh>
        {[-3.4, -1.7, 0, 1.7, 3.4].map((dx) => (
          <group key={dx} position={[dx, 0.45, 1.16]}>
            <mesh><boxGeometry args={[1.45, 0.72, 0.03]} /><meshStandardMaterial color="#f1f5f9" roughness={0.35} /></mesh>
            <mesh position={[0, 0.2, 0.03]}><boxGeometry args={[0.45, 0.04, 0.04]} /><meshStandardMaterial color={LAB_COLORS.navy} metalness={0.5} /></mesh>
          </group>
        ))}
        <mesh position={[0, 0.92, 0]} castShadow receiveShadow>
          <boxGeometry args={[9.7, 0.09, 2.5]} />
          <meshStandardMaterial color={LAB_COLORS.navyMid} roughness={0.28} metalness={0.15} />
        </mesh>
      </group>

      {/* Front Island Workbench */}
      <group position={[0.4, 0, 2.4]}>
        <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
          <boxGeometry args={[7.8, 0.88, 1.9]} />
          <meshStandardMaterial color={LAB_COLORS.white} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.92, 0]} castShadow receiveShadow>
          <boxGeometry args={[8.1, 0.09, 2.1]} />
          <meshStandardMaterial color={LAB_COLORS.navyMid} roughness={0.28} metalness={0.15} />
        </mesh>
      </group>

      {/* Two Ergonomic Lab Stools */}
      {[-1.5, 2.2].map((sx) => (
        <group key={sx} position={[sx, 0, 3.9]}>
          <mesh position={[0, 0.56, 0]} castShadow><cylinderGeometry args={[0.24, 0.24, 0.07, 24]} /><meshStandardMaterial color={LAB_COLORS.navy} roughness={0.45} /></mesh>
          <mesh position={[0, 0.28, 0]}><cylinderGeometry args={[0.04, 0.04, 0.52, 12]} /><meshStandardMaterial color="#94a3b8" metalness={0.6} /></mesh>
          <mesh position={[0, 0.03, 0]}><cylinderGeometry args={[0.28, 0.3, 0.05, 20]} /><meshStandardMaterial color="#64748b" metalness={0.5} /></mesh>
        </group>
      ))}
    </group>
  );
}

/* ---------------- 2. Biosafety Fume Hood (with Exhaust Duct) ---------------- */
function FumeHoodUnit({ showPin, onFocus, onStatus, onTelemetry }) {
  const { invalidate } = useThree();
  const sashRef = useRef();
  const [open, setOpen] = useState(false);

  const toggleSash = (e) => {
    e.stopPropagation();
    onFocus?.('hood');
    const next = !open;
    setOpen(next);
    onTelemetry?.('hood', next ? 'RAISED' : 'SEALED');
    gsap.to(sashRef.current.position, {
      y: next ? 1.92 : 1.38,
      duration: 0.6,
      ease: 'power2.out',
      onUpdate: () => invalidate(),
    });
    onStatus?.(next ? 'Biosafety Fume Hood sash raised — airflow active' : 'Biosafety Fume Hood sash lowered');
  };

  return (
    <group position={[5.6, 0, -3.5]} rotation={[0, -0.32, 0]}>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow><boxGeometry args={[2.2, 0.9, 1.4]} /><meshStandardMaterial color={LAB_COLORS.white} roughness={0.4} /></mesh>
      <mesh position={[0, 1.65, -0.1]} castShadow><boxGeometry args={[2.2, 1.5, 1.2]} /><meshStandardMaterial color="#f1f5f9" roughness={0.35} /></mesh>
      <mesh position={[0, 1.55, 0.02]}>
        <boxGeometry args={[1.95, 1.15, 0.98]} />
        <meshStandardMaterial color={open ? '#e0f2fe' : '#cbd5e1'} emissive={open ? '#38bdf8' : '#000000'} emissiveIntensity={open ? 0.15 : 0} side={THREE.BackSide} />
      </mesh>
      <mesh position={[0, 2.52, -0.1]} castShadow><boxGeometry args={[2.24, 0.25, 1.24]} /><meshStandardMaterial color={LAB_COLORS.navy} /></mesh>
      {/* Overhead Exhaust Ducting */}
      <mesh position={[0, 3.8, -0.15]} castShadow><cylinderGeometry args={[0.28, 0.28, 2.4, 20]} /><meshStandardMaterial color="#cbd5e1" metalness={0.5} roughness={0.3} /></mesh>

      <group
        ref={sashRef}
        position={[0, 1.38, 0.52]}
        onClick={toggleSash}
        onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { document.body.style.cursor = 'auto'; }}
      >
        <mesh><boxGeometry args={[1.98, 0.88, 0.03]} /><meshPhysicalMaterial color="#bae6fd" transmission={0.78} roughness={0.08} transparent opacity={0.45} /></mesh>
        <mesh position={[0, -0.44, 0.03]}><boxGeometry args={[1.98, 0.06, 0.06]} /><meshStandardMaterial color={LAB_COLORS.red} /></mesh>
      </group>
      <group position={[0, 2.95, 0]}>
        <StationPin visible={showPin} label="Fume Hood" onClick={() => onFocus?.('hood')} />
      </group>
    </group>
  );
}

/* ---------------- 3. -80°C Cryogenic Freezer (Flush CanvasTexture Screen) ---------------- */
function CryoFreezerUnit({ showPin, onStatus, onFocus, onTelemetry }) {
  const { invalidate } = useThree();
  const doorPivot = useRef();
  const rackARef = useRef();
  const rackBRef = useRef();
  const vaporRef = useRef();
  const [doorOpen, setDoorOpen] = useState(false);
  const [rackAOut, setRackAOut] = useState(false);
  const [rackBOut, setRackBOut] = useState(false);

  const screenTex = useFreezerScreenTexture(doorOpen);
  const vaporTex = useMemo(() => getSoftParticleTexture(), []);
  const vaporCount = 75;
  const vaporData = useMemo(() => {
    const pos = new Float32Array(vaporCount * 3);
    for (let i = 0; i < vaporCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 1.5;
      pos[i * 3 + 1] = 0.6 + Math.random() * 2.2;
      pos[i * 3 + 2] = 0.5 + Math.random() * 0.9;
    }
    return pos;
  }, []);

  useFrame((_, delta) => {
    if (doorOpen && vaporRef.current) {
      const attr = vaporRef.current.geometry.attributes.position;
      for (let i = 0; i < vaporCount; i++) {
        attr.array[i * 3 + 1] -= delta * 0.25;
        attr.array[i * 3 + 2] += delta * 0.35;
        if (attr.array[i * 3 + 2] > 2.2 || attr.array[i * 3 + 1] < 0.15) {
          attr.array[i * 3] = (Math.random() - 0.5) * 1.4;
          attr.array[i * 3 + 1] = 0.8 + Math.random() * 2.0;
          attr.array[i * 3 + 2] = 0.55;
        }
      }
      attr.needsUpdate = true;
      invalidate();
    }
  });

  const toggleDoor = (e) => {
    e.stopPropagation();
    onFocus?.('freezer');
    const next = !doorOpen;
    setDoorOpen(next);
    onTelemetry?.('freezer', next ? '-76.4°C OPEN' : '-80.0°C');
    if (!next) {
      setRackAOut(false);
      setRackBOut(false);
      if (rackARef.current) gsap.to(rackARef.current.position, { z: 0.05, duration: 0.4 });
      if (rackBRef.current) gsap.to(rackBRef.current.position, { z: 0.05, duration: 0.4 });
    }
    if (doorPivot.current) {
      gsap.to(doorPivot.current.rotation, { y: next ? -1.65 : 0, duration: 0.7, ease: 'power2.out', onUpdate: () => invalidate() });
    }
    onStatus?.(next ? '-80°C Freezer opened — click any cryo rack inside to slide it out' : '-80°C Freezer sealed');
  };

  const toggleRack = (which, e) => {
    e.stopPropagation();
    if (!doorOpen) {
      toggleDoor(e);
      return;
    }
    if (which === 'A') {
      const next = !rackAOut;
      setRackAOut(next);
      gsap.to(rackARef.current.position, { z: next ? 1.35 : 0.05, duration: 0.55, ease: 'power2.out', onUpdate: () => invalidate() });
      onStatus?.(next ? 'Upper Cryo Rack A pulled out' : 'Upper Cryo Rack A returned');
    } else {
      const next = !rackBOut;
      setRackBOut(next);
      gsap.to(rackBRef.current.position, { z: next ? 1.35 : 0.05, duration: 0.55, ease: 'power2.out', onUpdate: () => invalidate() });
      onStatus?.(next ? 'Lower Cryo Rack B pulled out' : 'Lower Cryo Rack B returned');
    }
  };

  return (
    <group position={[-5.4, 0, -2.8]} rotation={[0, 0.35, 0]}>
      <group position={[0, 1.6, 0]}>
        <mesh position={[0, 0, -0.65]} castShadow><boxGeometry args={[2.0, 3.2, 0.18]} /><meshStandardMaterial color={LAB_COLORS.white} roughness={0.35} /></mesh>
        <mesh position={[-0.92, 0, 0]} castShadow><boxGeometry args={[0.16, 3.2, 1.3]} /><meshStandardMaterial color={LAB_COLORS.white} roughness={0.35} /></mesh>
        <mesh position={[0.92, 0, 0]} castShadow><boxGeometry args={[0.16, 3.2, 1.3]} /><meshStandardMaterial color={LAB_COLORS.white} roughness={0.35} /></mesh>
        <mesh position={[0, 1.52, 0]} castShadow><boxGeometry args={[2.0, 0.16, 1.3]} /><meshStandardMaterial color={LAB_COLORS.navy} /></mesh>
        <mesh position={[0, -1.52, 0]} castShadow><boxGeometry args={[2.0, 0.16, 1.3]} /><meshStandardMaterial color={LAB_COLORS.navy} /></mesh>
        <mesh position={[0, 0, -0.08]}><boxGeometry args={[1.66, 2.85, 1.0]} /><meshStandardMaterial color="#dbeafe" side={THREE.BackSide} /></mesh>
        <mesh position={[0, 0.35, 0]}><boxGeometry args={[1.66, 0.05, 1.1]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
        <mesh position={[0, -0.55, 0]}><boxGeometry args={[1.66, 0.05, 1.1]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
      </group>

      {[
        { ref: rackARef, y: 2.04, key: 'A', colors: [LAB_COLORS.red, LAB_COLORS.blue, LAB_COLORS.emerald] },
        { ref: rackBRef, y: 1.14, key: 'B', colors: [LAB_COLORS.amber, LAB_COLORS.violet, LAB_COLORS.red] },
      ].map((r) => (
        <group
          key={r.key}
          ref={r.ref}
          position={[0, r.y, 0.05]}
          onClick={(e) => toggleRack(r.key, e)}
          onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
          onPointerOut={() => { document.body.style.cursor = 'auto'; }}
        >
          <mesh castShadow><boxGeometry args={[1.4, 0.12, 0.9]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
          <mesh position={[0, 0.03, 0.47]}><boxGeometry args={[0.55, 0.07, 0.05]} /><meshStandardMaterial color={LAB_COLORS.red} /></mesh>
          {r.colors.map((c, idx) => (
            <group key={idx} position={[-0.4 + idx * 0.4, 0.06, 0]} scale={0.28}>
              <TubeModel color={c} fill={0.78} interactive={false} />
            </group>
          ))}
        </group>
      ))}

      <group
        ref={doorPivot}
        position={[-1.0, 1.6, 0.65]}
        onClick={toggleDoor}
        onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { document.body.style.cursor = 'auto'; }}
      >
        <mesh position={[1.0, 0, 0.07]} castShadow><boxGeometry args={[2.0, 3.2, 0.14]} /><meshStandardMaterial color={LAB_COLORS.white} roughness={0.3} /></mesh>
        <mesh position={[1.0, 1.15, 0.15]}><boxGeometry args={[1.7, 0.48, 0.02]} /><meshStandardMaterial color={LAB_COLORS.navy} /></mesh>
        <mesh position={[1.0, 1.15, 0.165]}>
          <planeGeometry args={[1.5, 0.38]} />
          <meshBasicMaterial map={screenTex} />
        </mesh>
        <mesh position={[1.78, 0, 0.2]} castShadow><boxGeometry args={[0.09, 0.85, 0.1]} /><meshStandardMaterial color={LAB_COLORS.red} /></mesh>
      </group>

      {doorOpen && (
        <points ref={vaporRef}>
          <bufferGeometry><bufferAttribute attach="attributes-position" count={vaporCount} array={vaporData} itemSize={3} /></bufferGeometry>
          <pointsMaterial map={vaporTex} size={0.5} transparent opacity={0.45} depthWrite={false} color="#e0f2fe" />
        </points>
      )}

      <group position={[0, 3.45, 0]}>
        <StationPin visible={showPin} label="-80°C Freezer" onClick={() => onFocus?.('freezer')} />
      </group>
    </group>
  );
}

/* ---------------- 4. Centrifuge (Recessed Rotor Chamber + Proper Lid) ---------------- */
function CentrifugeUnit({ showPin, onStatus, onFocus, onTelemetry }) {
  const { invalidate } = useThree();
  const lidRef = useRef();
  const rotorRef = useRef();
  const [lidOpen, setLidOpen] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const speedRef = useRef(0);

  useFrame((_, delta) => {
    const targetSpeed = spinning ? 24 : 0;
    speedRef.current = THREE.MathUtils.lerp(speedRef.current, targetSpeed, Math.min(1, delta * 3));
    if (rotorRef.current && speedRef.current > 0.05) {
      rotorRef.current.rotation.y += speedRef.current * delta;
      invalidate();
    }
  });

  const toggleLid = (e) => {
    e.stopPropagation();
    onFocus?.('centrifuge');
    if (spinning) {
      setSpinning(false);
      onTelemetry?.('centrifuge', 'STANDBY');
    }
    const next = !lidOpen;
    setLidOpen(next);
    gsap.to(lidRef.current.rotation, { x: next ? -1.45 : 0, duration: 0.55, ease: 'power2.out', onUpdate: () => invalidate() });
    onStatus?.(next ? 'Centrifuge lid opened — click front panel to close & spin' : 'Centrifuge lid closed — click front button to spin 12,000 RPM');
  };

  const toggleSpin = (e) => {
    e.stopPropagation();
    onFocus?.('centrifuge');
    if (lidOpen) {
      setLidOpen(false);
      gsap.to(lidRef.current.rotation, { x: 0, duration: 0.4 });
    }
    const next = !spinning;
    setSpinning(next);
    onTelemetry?.('centrifuge', next ? '12,000 RPM' : 'STANDBY');
    onStatus?.(next ? 'Centrifuge spinning at 12,000 RPM — click again to brake' : 'Centrifuge braked — click lid to inspect tubes');
  };

  return (
    <group position={[-2.6, 0.96, -1.2]}>
      {/* Main Housing */}
      <mesh position={[0, 0.36, 0]} castShadow receiveShadow><boxGeometry args={[1.48, 0.72, 1.38]} /><meshStandardMaterial color={LAB_COLORS.white} roughness={0.32} /></mesh>
      {/* Recessed Dark Rotor Well */}
      <mesh position={[0, 0.56, -0.05]}><cylinderGeometry args={[0.52, 0.52, 0.22, 28]} /><meshStandardMaterial color="#1e293b" /></mesh>
      {/* Spinning Rotor Inside Well (never pokes through closed lid) */}
      <group ref={rotorRef} position={[0, 0.5, -0.05]}>
        <mesh><cylinderGeometry args={[0.4, 0.44, 0.08, 24]} /><meshStandardMaterial color={LAB_COLORS.navy} metalness={0.5} roughness={0.3} /></mesh>
        {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((ang, i) => (
          <mesh key={i} position={[Math.cos(ang) * 0.27, 0.07, Math.sin(ang) * 0.27]}>
            <cylinderGeometry args={[0.05, 0.038, 0.14, 14]} />
            <meshStandardMaterial color={i % 2 === 0 ? LAB_COLORS.red : LAB_COLORS.blue} />
          </mesh>
        ))}
      </group>
      {/* Hinged Tinted Lid with Navy Trim */}
      <group
        ref={lidRef}
        position={[0, 0.72, -0.68]}
        onClick={toggleLid}
        onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { document.body.style.cursor = 'auto'; }}
      >
        <mesh position={[0, 0.05, 0.63]} castShadow>
          <boxGeometry args={[1.44, 0.1, 1.26]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.25} metalness={0.1} />
        </mesh>
        <mesh position={[0, 0.105, 0.63]}>
          <cylinderGeometry args={[0.42, 0.42, 0.02, 24]} />
          <meshPhysicalMaterial color="#38bdf8" transmission={0.6} roughness={0.1} transparent opacity={0.55} />
        </mesh>
      </group>
      {/* Front Control Panel */}
      <group
        position={[0, 0.28, 0.7]}
        onClick={toggleSpin}
        onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { document.body.style.cursor = 'auto'; }}
      >
        <mesh><boxGeometry args={[1.15, 0.36, 0.04]} /><meshStandardMaterial color={LAB_COLORS.navy} /></mesh>
        <mesh position={[0.36, 0, 0.03]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.08, 0.08, 0.03, 18]} />
          <meshStandardMaterial color={spinning ? LAB_COLORS.emerald : LAB_COLORS.red} emissive={spinning ? LAB_COLORS.emerald : LAB_COLORS.red} emissiveIntensity={0.45} />
        </mesh>
      </group>
      <group position={[0, 1.25, 0]}>
        <StationPin visible={showPin} label="Centrifuge" onClick={() => onFocus?.('centrifuge')} />
      </group>
    </group>
  );
}

/* ---------------- 5. Liquid Transfer Bench (Capless pouring + resting caps) ---------------- */
function LiquidTransferBench({ showPin, onStatus, onFocus }) {
  const { invalidate } = useThree();
  const srcRef = useRef();
  const [stage, setStage] = useState(0);
  const [srcFill, setSrcFill] = useState(0.85);
  const [dstFill, setDstFill] = useState(0.2);

  const pourCurve = useMemo(() => new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0.46, 1.78, 0),
    new THREE.Vector3(0.54, 1.72, 0),
    new THREE.Vector3(0.55, 0.65, 0)
  ), []);

  useFrame((_, delta) => {
    if (stage === 1) {
      setSrcFill((f) => Math.max(0.15, f - delta * 0.24));
      setDstFill((f) => Math.min(0.88, f + delta * 0.24));
      invalidate();
    }
  });

  const handleStepClick = (e) => {
    e.stopPropagation();
    onFocus?.('liquid');
    if (stage === 0) {
      setStage(1);
      onStatus?.('Pouring reagent from SRC-01 into DST-02 — click again to return vial');
      gsap.to(srcRef.current.position, { x: -0.62, y: 2.05, duration: 0.6, ease: 'power2.out', onUpdate: () => invalidate() });
      gsap.to(srcRef.current.rotation, { z: -1.12, duration: 0.6, delay: 0.18, ease: 'power2.out', onUpdate: () => invalidate() });
    } else if (stage === 1) {
      setStage(2);
      onStatus?.('Liquid transfer complete — click again to refill & reset');
      gsap.to(srcRef.current.rotation, { z: 0, duration: 0.45, onUpdate: () => invalidate() });
      gsap.to(srcRef.current.position, { x: -0.55, y: 0.12, duration: 0.55, ease: 'power2.out', onUpdate: () => invalidate() });
    } else {
      setStage(0);
      setSrcFill(0.85);
      setDstFill(0.2);
      onStatus?.('Vials refilled — click SRC-01 to pour again');
    }
  };

  return (
    <group
      position={[0.4, 0.96, -1.1]}
      onClick={handleStepClick}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      <mesh position={[-0.55, 0.06, 0]} castShadow><cylinderGeometry args={[0.28, 0.32, 0.12, 24]} /><meshStandardMaterial color={LAB_COLORS.navy} /></mesh>
      <mesh position={[0.55, 0.06, 0]} castShadow><cylinderGeometry args={[0.28, 0.32, 0.12, 24]} /><meshStandardMaterial color="#334155" /></mesh>

      {/* Resting removed caps neatly on the bench */}
      <mesh position={[-0.95, 0.09, 0.35]} castShadow><cylinderGeometry args={[0.15, 0.14, 0.16, 18]} /><meshStandardMaterial color={LAB_COLORS.red} /></mesh>
      <mesh position={[0.95, 0.09, 0.35]} castShadow><cylinderGeometry args={[0.15, 0.14, 0.16, 18]} /><meshStandardMaterial color={LAB_COLORS.blue} /></mesh>

      <group ref={srcRef} position={[-0.55, 0.12, 0]} scale={0.55}>
        <TubeModel color={LAB_COLORS.red} fill={srcFill} hideCap={true} gravityLiquid={true} label="SRC-01" interactive={false} />
      </group>
      <group position={[0.55, 0.12, 0]} scale={0.55}>
        <TubeModel color={dstFill > 0.45 ? '#7c3aed' : LAB_COLORS.blue} fill={dstFill} hideCap={true} gravityLiquid={true} label="DST-02" interactive={false} />
      </group>

      {stage === 1 && (
        <mesh>
          <tubeGeometry args={[pourCurve, 18, 0.024, 8, false]} />
          <meshStandardMaterial color={LAB_COLORS.red} transparent opacity={0.85} />
        </mesh>
      )}

      <group position={[0, 1.95, 0]}>
        <StationPin visible={showPin} label="Liquid Transfer" onClick={() => onFocus?.('liquid')} />
      </group>
    </group>
  );
}

/* ---------------- 6. Robotic Arm Station (Industrial Joint Styling) ---------------- */
function RoboticArmUnit({ showPin, onStatus, onFocus }) {
  const { invalidate } = useThree();
  const baseRef = useRef();
  const shoulderRef = useRef();
  const elbowRef = useRef();
  const [tubeSlot, setTubeSlot] = useState(0);
  const slots = [-0.65, 0, 0.65];

  const moveTube = (e) => {
    e.stopPropagation();
    onFocus?.('robot');
    const nextSlot = (tubeSlot + 1) % 3;
    onStatus?.(`Robotic Arm picking ROB-01 and placing into Slot #${nextSlot + 1}`);
    const tl = gsap.timeline({ onUpdate: () => invalidate() });
    tl.to(shoulderRef.current.rotation, { x: 0.45, duration: 0.35 })
      .to(elbowRef.current.rotation, { x: 0.85, duration: 0.35 }, '<')
      .to(baseRef.current.rotation, { y: (nextSlot - 1) * 0.55, duration: 0.5 })
      .call(() => setTubeSlot(nextSlot))
      .to(shoulderRef.current.rotation, { x: 0.15, duration: 0.35 })
      .to(elbowRef.current.rotation, { x: 0.45, duration: 0.35 }, '<');
  };

  return (
    <group
      position={[3.6, 0.96, -1.2]}
      onClick={moveTube}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      <mesh position={[0, 0.12, -0.45]} castShadow><cylinderGeometry args={[0.42, 0.48, 0.24, 24]} /><meshStandardMaterial color={LAB_COLORS.navy} metalness={0.4} /></mesh>
      <group ref={baseRef} position={[0, 0.24, -0.45]}>
        <mesh position={[0, 0.15, 0]} castShadow><cylinderGeometry args={[0.26, 0.3, 0.3, 20]} /><meshStandardMaterial color={LAB_COLORS.white} /></mesh>
        <group ref={shoulderRef} position={[0, 0.3, 0]} rotation={[0.15, 0, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.14, 0.14, 0.36, 18]} /><meshStandardMaterial color={LAB_COLORS.red} /></mesh>
          <mesh position={[0, 0.55, 0]} castShadow><boxGeometry args={[0.18, 1.1, 0.18]} /><meshStandardMaterial color={LAB_COLORS.navyMid} /></mesh>
          <group ref={elbowRef} position={[0, 1.1, 0]} rotation={[0.45, 0, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.11, 0.11, 0.3, 18]} /><meshStandardMaterial color={LAB_COLORS.red} /></mesh>
            <mesh position={[0, 0.45, 0]} castShadow><boxGeometry args={[0.14, 0.9, 0.14]} /><meshStandardMaterial color={LAB_COLORS.white} /></mesh>
            {/* Dual Gripper Claw */}
            <group position={[0, 0.94, 0]}>
              <mesh><cylinderGeometry args={[0.1, 0.1, 0.1, 16]} /><meshStandardMaterial color={LAB_COLORS.navy} /></mesh>
              <mesh position={[-0.1, 0.1, 0]}><boxGeometry args={[0.04, 0.18, 0.1]} /><meshStandardMaterial color={LAB_COLORS.red} /></mesh>
              <mesh position={[0.1, 0.1, 0]}><boxGeometry args={[0.04, 0.18, 0.1]} /><meshStandardMaterial color={LAB_COLORS.red} /></mesh>
            </group>
          </group>
        </group>
      </group>

      <mesh position={[0, 0.08, 0.55]} castShadow><boxGeometry args={[1.9, 0.16, 0.65]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
      {slots.map((sx, idx) => (
        <mesh key={sx} position={[sx, 0.165, 0.55]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.14, 0.2, 20]} />
          <meshBasicMaterial color={idx === tubeSlot ? LAB_COLORS.emerald : LAB_COLORS.red} />
        </mesh>
      ))}
      <group position={[slots[tubeSlot], 0.16, 0.55]} scale={0.4}>
        <TubeModel color={LAB_COLORS.emerald} fill={0.75} label="ROB-01" interactive={false} />
      </group>

      <group position={[0, 2.25, 0]}>
        <StationPin visible={showPin} label="Robotic Arm" onClick={() => onFocus?.('robot')} />
      </group>
    </group>
  );
}

/* ---------------- 7. Vial Assembly Bench ---------------- */
function AssemblyBench({ showPin, onStatus, onFocus, onTelemetry }) {
  const { invalidate } = useThree();
  const [step, setStep] = useState(0);

  const advance = (e) => {
    e.stopPropagation();
    onFocus?.('assembly');
    const next = step >= 4 ? 0 : step + 1;
    setStep(next);
    onTelemetry?.('assembly', `${next}/4`);
    const msgs = [
      'Parts separated — click to mount Glass Body (1/4)',
      'Glass Body mounted — click to attach LAB-ID Sleeve (2/4)',
      'LAB-ID Sleeve applied — click to seat Silicone O-Ring (3/4)',
      'Silicone O-Ring seated — click to screw Threaded Cap (4/4)',
      'Vial fully assembled! Click again to disassemble',
    ];
    onStatus?.(msgs[next]);
    invalidate();
  };

  return (
    <group
      position={[-1.8, 0.96, 2.35]}
      onClick={advance}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      <mesh position={[0, 0.06, 0]} castShadow><cylinderGeometry args={[0.38, 0.44, 0.12, 24]} /><meshStandardMaterial color={LAB_COLORS.navy} /></mesh>
      <mesh position={[0, 0.125, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.28, 0.35, 24]} /><meshBasicMaterial color={step === 4 ? LAB_COLORS.emerald : LAB_COLORS.red} /></mesh>

      <group position={step >= 1 ? [0, 0.12, 0] : [-0.9, 0.12, 0.2]}>
        <mesh position={[0, 0.68, 0]} castShadow><cylinderGeometry args={[0.2, 0.2, 1.3, 24]} /><meshPhysicalMaterial color="#e2e8f0" roughness={0.08} transmission={0.8} transparent opacity={0.75} /></mesh>
      </group>
      <mesh position={step >= 2 ? [0, 0.78, 0] : [-0.6, 0.26, -0.35]}>
        <cylinderGeometry args={[0.21, 0.21, 0.36, 24, 1, true]} />
        <meshStandardMaterial color={LAB_COLORS.white} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={step >= 3 ? [0, 1.44, 0] : [0.65, 0.08, -0.3]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.18, 0.025, 10, 24]} />
        <meshStandardMaterial color="#334155" />
      </mesh>
      <mesh position={step >= 4 ? [0, 1.56, 0] : [0.95, 0.14, 0.2]} castShadow>
        <cylinderGeometry args={[0.23, 0.21, 0.2, 24]} />
        <meshStandardMaterial color={LAB_COLORS.red} />
      </mesh>

      <group position={[0, 1.85, 0]}>
        <StationPin visible={showPin} label="Vial Assembly" onClick={() => onFocus?.('assembly')} />
      </group>
    </group>
  );
}

/* ---------------- 8. Vortex Mixer ---------------- */
function VortexMixerUnit({ showPin, onStatus, onFocus }) {
  const { invalidate } = useThree();
  const tubeRef = useRef();
  const [mixing, setMixing] = useState(false);

  useFrame(({ clock }) => {
    if (mixing && tubeRef.current) {
      const t = clock.getElapsedTime() * 28;
      tubeRef.current.position.x = Math.cos(t) * 0.03;
      tubeRef.current.position.z = Math.sin(t) * 0.03;
      tubeRef.current.rotation.z = Math.sin(t) * 0.06;
      invalidate();
    } else if (tubeRef.current) {
      tubeRef.current.position.x = 0;
      tubeRef.current.position.z = 0;
      tubeRef.current.rotation.z = 0;
    }
  });

  const toggleMix = (e) => {
    e.stopPropagation();
    onFocus?.('vortex');
    const next = !mixing;
    setMixing(next);
    onStatus?.(next ? 'Vortex Mixer active at 2,800 RPM — click to stop' : 'Vortex Mixer stopped');
  };

  return (
    <group
      position={[0.5, 0.96, 2.35]}
      onClick={toggleMix}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      <mesh position={[0, 0.16, 0]} castShadow><cylinderGeometry args={[0.38, 0.45, 0.32, 24]} /><meshStandardMaterial color={LAB_COLORS.navy} /></mesh>
      <mesh position={[0, 0.34, 0]}><cylinderGeometry args={[0.24, 0.26, 0.08, 20]} /><meshStandardMaterial color={mixing ? LAB_COLORS.emerald : LAB_COLORS.red} /></mesh>
      <group ref={tubeRef} position={[0, 0.38, 0]} scale={0.42}>
        <TubeModel color={LAB_COLORS.amber} fill={0.72} label="VTX-09" interactive={false} />
      </group>
      <group position={[0, 1.7, 0]}>
        <StationPin visible={showPin} label="Vortex Mixer" onClick={() => onFocus?.('vortex')} />
      </group>
    </group>
  );
}

/* ---------------- 9. Compound Binocular Optical Microscope ---------------- */
function MicroscopeBench({ showPin, onEnterMicroscope, onStatus }) {
  const { invalidate } = useThree();
  const turretRef = useRef();
  const [objIdx, setObjIdx] = useState(0);

  const rotateTurret = (e) => {
    e.stopPropagation();
    const next = (objIdx + 1) % 3;
    setObjIdx(next);
    if (turretRef.current) {
      gsap.to(turretRef.current.rotation, { y: next * ((Math.PI * 2) / 3), duration: 0.45, ease: 'power2.out', onUpdate: () => invalidate() });
    }
    onStatus?.(`Switched microscope objective to ${['4x Scanning', '10x Low Power', '40x High Dry'][next]} · Click stage to view`);
  };

  return (
    <group
      position={[2.7, 0.96, 2.35]}
      onClick={(e) => {
        e.stopPropagation();
        onStatus?.('Optical Microscope View · Use 10x / 40x / 100x magnification or click cells to identify');
        onEnterMicroscope();
      }}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      <mesh position={[0, 0.06, 0.05]} castShadow receiveShadow><boxGeometry args={[0.92, 0.12, 1.18]} /><meshStandardMaterial color={LAB_COLORS.white} roughness={0.32} /></mesh>
      <mesh position={[0, 0.13, 0.15]}><cylinderGeometry args={[0.16, 0.2, 0.04, 24]} /><meshStandardMaterial color={LAB_COLORS.navy} /></mesh>
      <mesh position={[0, 0.155, 0.15]}><cylinderGeometry args={[0.11, 0.11, 0.02, 20]} /><meshStandardMaterial color="#e0f2fe" emissive="#38bdf8" emissiveIntensity={1.4} /></mesh>
      <mesh position={[0, 0.36, 0.15]}><cylinderGeometry args={[0.06, 0.14, 0.38, 16, 1, true]} /><meshBasicMaterial color="#7dd3fc" transparent opacity={0.18} side={THREE.DoubleSide} /></mesh>

      <mesh position={[0, 0.68, -0.34]} castShadow><boxGeometry args={[0.2, 1.16, 0.24]} /><meshStandardMaterial color={LAB_COLORS.white} roughness={0.3} /></mesh>
      <mesh position={[0, 1.24, -0.14]} rotation={[0.35, 0, 0]} castShadow><boxGeometry args={[0.2, 0.22, 0.52]} /><meshStandardMaterial color={LAB_COLORS.navy} roughness={0.35} /></mesh>

      {[-0.14, 0.14].map((kx) => (
        <group key={kx} position={[kx, 0.42, -0.34]} rotation={[0, 0, Math.PI / 2]}>
          <mesh castShadow><cylinderGeometry args={[0.09, 0.09, 0.06, 20]} /><meshStandardMaterial color={LAB_COLORS.navy} metalness={0.4} roughness={0.35} /></mesh>
          <mesh position={[0, kx > 0 ? 0.04 : -0.04, 0]}><cylinderGeometry args={[0.055, 0.055, 0.04, 18]} /><meshStandardMaterial color={LAB_COLORS.red} metalness={0.3} /></mesh>
        </group>
      ))}

      <group position={[0, 0.56, 0.08]}>
        <mesh castShadow><boxGeometry args={[0.72, 0.05, 0.68]} /><meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.3} /></mesh>
        <mesh position={[0, 0.032, 0.06]}><boxGeometry args={[0.48, 0.015, 0.2]} /><meshPhysicalMaterial color="#e0f2fe" transmission={0.75} roughness={0.05} transparent opacity={0.85} /></mesh>
        <mesh position={[0, 0.042, 0.06]}><boxGeometry args={[0.14, 0.008, 0.14]} /><meshStandardMaterial color={LAB_COLORS.red} emissive={LAB_COLORS.red} emissiveIntensity={0.25} /></mesh>
        {[-0.14, 0.14].map((cx) => (
          <mesh key={cx} position={[cx, 0.042, -0.02]}><boxGeometry args={[0.03, 0.01, 0.16]} /><meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.2} /></mesh>
        ))}
      </group>

      <group ref={turretRef} position={[0, 1.05, 0.08]} onClick={rotateTurret}>
        <mesh castShadow><cylinderGeometry args={[0.17, 0.19, 0.09, 24]} /><meshStandardMaterial color="#334155" metalness={0.55} roughness={0.25} /></mesh>
        {[
          { ang: 0, color: LAB_COLORS.red, len: 0.24 },
          { ang: (Math.PI * 2) / 3, color: LAB_COLORS.amber, len: 0.28 },
          { ang: (Math.PI * 4) / 3, color: LAB_COLORS.blue, len: 0.32 },
        ].map((obj, idx) => (
          <group key={idx} position={[Math.sin(obj.ang) * 0.11, -0.14, Math.cos(obj.ang) * 0.11]}>
            <mesh castShadow><cylinderGeometry args={[0.035, 0.028, obj.len, 16]} /><meshStandardMaterial color="#e2e8f0" metalness={0.7} roughness={0.2} /></mesh>
            <mesh position={[0, 0.04, 0]}><cylinderGeometry args={[0.038, 0.038, 0.035, 16]} /><meshStandardMaterial color={obj.color} /></mesh>
          </group>
        ))}
      </group>

      <group position={[0, 1.38, -0.02]}>
        <mesh castShadow><cylinderGeometry args={[0.13, 0.15, 0.24, 20]} /><meshStandardMaterial color={LAB_COLORS.white} roughness={0.3} /></mesh>
        {[-0.085, 0.085].map((ex) => (
          <group key={ex} position={[ex, 0.16, 0.14]} rotation={[0.72, 0, 0]}>
            <mesh castShadow><cylinderGeometry args={[0.048, 0.052, 0.36, 18]} /><meshStandardMaterial color={LAB_COLORS.navy} roughness={0.3} /></mesh>
            <mesh position={[0, 0.19, 0]}><cylinderGeometry args={[0.056, 0.056, 0.05, 18]} /><meshStandardMaterial color="#0f172a" /></mesh>
            <mesh position={[0, 0.218, 0]}><cylinderGeometry args={[0.038, 0.038, 0.01, 16]} /><meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.45} /></mesh>
          </group>
        ))}
      </group>

      <group position={[0, 1.95, 0]}>
        <StationPin visible={showPin} label="Microscope" onClick={onEnterMicroscope} />
      </group>
    </group>
  );
}

/* ---------------- Microscopic Interior World ---------------- */
function BiconcaveRbc({ position, speed, onSelect }) {
  const ref = useRef();
  const geo = useMemo(() => {
    const pts = [];
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI;
      const r = Math.sin(t) * 0.38;
      const thickness = 0.045 + 0.095 * Math.pow(Math.sin(t), 2);
      pts.push(new THREE.Vector2(r, thickness));
    }
    for (let i = steps; i >= 0; i--) {
      const t = (i / steps) * Math.PI;
      const r = Math.sin(t) * 0.38;
      const thickness = -(0.045 + 0.095 * Math.pow(Math.sin(t), 2));
      pts.push(new THREE.Vector2(r, thickness));
    }
    return new THREE.LatheGeometry(pts, 28);
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() * speed;
    if (ref.current) {
      ref.current.rotation.x = Math.sin(t * 0.6) * 0.5 + 0.4;
      ref.current.rotation.z = t * 0.35;
      ref.current.position.y = position[1] + Math.sin(t + position[0]) * 0.16;
    }
  });

  return (
    <mesh
      ref={ref}
      geometry={geo}
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect('Erythrocyte (Red Blood Cell) · 7.5 µm · Biconcave');
      }}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      <meshPhysicalMaterial color="#dc2626" roughness={0.35} clearcoat={0.4} emissive="#7f1d1d" emissiveIntensity={0.28} />
    </mesh>
  );
}

function MicroscopicWorld({ onExit }) {
  const { camera, invalidate } = useThree();
  const [inspected, setInspected] = useState('Click any cell, dsDNA strand or enzyme to inspect');
  const [mag, setMag] = useState('40x');
  const pairs = useMemo(() => Array.from({ length: 12 }, (_, i) => i), []);
  const helixRef = useRef();
  const dustRef = useRef();

  const dust = useMemo(() => {
    const arr = new Float32Array(260 * 3);
    for (let i = 0; i < 260; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 10;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 5 + 2;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 10;
    }
    return arr;
  }, []);

  useEffect(() => {
    gsap.to(camera.position, { x: 0, y: 2.3, z: 4.8, duration: 0.9, ease: 'power3.out', onUpdate: () => invalidate() });
  }, [camera, invalidate]);

  const setMagnification = (level) => {
    setMag(level);
    const zMap = { '10x': 6.6, '40x': 4.4, '100x': 2.6 };
    gsap.to(camera.position, { x: 0, y: 2.1, z: zMap[level], duration: 0.65, ease: 'power2.out', onUpdate: () => invalidate() });
  };

  useFrame(({ clock }) => {
    if (helixRef.current) helixRef.current.rotation.y = clock.getElapsedTime() * 0.45;
    if (dustRef.current) dustRef.current.rotation.y = clock.getElapsedTime() * 0.025;
  });

  return (
    <group>
      <mesh>
        <sphereGeometry args={[24, 32, 24]} />
        <meshBasicMaterial color="#060c18" side={THREE.BackSide} />
      </mesh>
      <fogExp2 attach="fog" args={['#060c18', 0.065]} />

      <group position={[0, 0.5, 0]}>
        <polarGridHelper args={[4.5, 12, 6, 48, '#1e3a5f', '#0f2744']} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <ringGeometry args={[4.45, 4.55, 64]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.45} />
        </mesh>
      </group>

      <points ref={dustRef}>
        <bufferGeometry><bufferAttribute attach="attributes-position" count={260} array={dust} itemSize={3} /></bufferGeometry>
        <pointsMaterial size={0.055} color="#7dd3fc" transparent opacity={0.65} />
      </points>

      <group
        ref={helixRef}
        position={[-1.3, 2.1, -0.4]}
        onClick={(e) => { e.stopPropagation(); setInspected('dsDNA Double Helix · 14.2 kb · B-Form'); }}
        onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { document.body.style.cursor = 'auto'; }}
      >
        {pairs.map((i) => {
          const y = (i - 5.5) * 0.22;
          const a = i * 0.55;
          const x = Math.cos(a) * 0.36;
          const z = Math.sin(a) * 0.36;
          return (
            <group key={i} position={[0, y, 0]}>
              <mesh position={[x, 0, z]}><sphereGeometry args={[0.072, 12, 12]} /><meshStandardMaterial color={LAB_COLORS.blue} emissive={LAB_COLORS.blue} emissiveIntensity={0.45} /></mesh>
              <mesh position={[-x, 0, -z]}><sphereGeometry args={[0.072, 12, 12]} /><meshStandardMaterial color={LAB_COLORS.red} emissive={LAB_COLORS.red} emissiveIntensity={0.45} /></mesh>
              <mesh rotation={[0, -a, Math.PI / 2]}><cylinderGeometry args={[0.018, 0.018, 0.72, 6]} /><meshStandardMaterial color="#cbd5e1" emissive="#475569" emissiveIntensity={0.25} /></mesh>
            </group>
          );
        })}
      </group>

      <BiconcaveRbc position={[0.5, 1.8, 0.5]} speed={0.85} onSelect={setInspected} />
      <BiconcaveRbc position={[1.5, 2.5, -0.9]} speed={0.7} onSelect={setInspected} />
      <BiconcaveRbc position={[-0.2, 2.7, -1.3]} speed={0.9} onSelect={setInspected} />

      <group
        position={[-0.3, 1.45, 0.9]}
        onClick={(e) => { e.stopPropagation(); setInspected('Leukocyte (Neutrophil) · 12 µm · Multi-lobed Nucleus'); }}
        onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { document.body.style.cursor = 'auto'; }}
      >
        <mesh><sphereGeometry args={[0.42, 24, 24]} /><meshPhysicalMaterial color="#e0e7ff" transmission={0.65} roughness={0.15} transparent opacity={0.45} /></mesh>
        <mesh position={[-0.1, 0.04, 0]}><sphereGeometry args={[0.16, 16, 16]} /><meshStandardMaterial color="#7c3aed" emissive="#5b21b6" emissiveIntensity={0.4} /></mesh>
        <mesh position={[0.12, -0.05, 0.05]}><sphereGeometry args={[0.14, 16, 16]} /><meshStandardMaterial color="#7c3aed" emissive="#5b21b6" emissiveIntensity={0.4} /></mesh>
      </group>

      <mesh
        position={[1.35, 1.45, 0.85]}
        onClick={(e) => { e.stopPropagation(); setInspected('Taq Polymerase Enzyme · 94 kDa'); }}
        onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { document.body.style.cursor = 'auto'; }}
      >
        <icosahedronGeometry args={[0.28, 1]} />
        <meshStandardMaterial color={LAB_COLORS.emerald} emissive={LAB_COLORS.emerald} emissiveIntensity={0.4} roughness={0.25} />
      </mesh>

      <Html position={[0, 0.25, 0]} center>
        <div className="flex flex-wrap items-center justify-center gap-2 bg-slate-950/90 border border-slate-700/80 rounded-full px-4 py-2 shadow-xl pointer-events-auto select-none whitespace-nowrap">
          <div className="flex items-center gap-1 pr-2 border-r border-slate-700">
            {['10x', '40x', '100x'].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setMagnification(lvl)}
                className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold transition-colors ${
                  mag === lvl ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
          <span className="text-[11px] font-mono text-cyan-300">{inspected}</span>
          <button
            type="button"
            onClick={onExit}
            className="ml-1 px-3 py-1 rounded-full bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold transition-colors"
          >
            Exit Microscope
          </button>
        </div>
      </Html>
    </group>
  );
}

/* ---------------- Main Exported Lab Room ---------------- */
export default function ScientificLabRoom({ focusTarget, controlsRef, onFocusChange, onStatus }) {
  const { camera, invalidate } = useThree();
  const [microscopeMode, setMicroscopeMode] = useState(false);
  const [telemetry, setTelemetry] = useState({
    freezer: '-80.0°C',
    centrifuge: 'STANDBY',
    hood: 'SEALED',
    assembly: '0/4',
  });

  const updateTelemetry = (key, val) => {
    setTelemetry((prev) => ({ ...prev, [key]: val }));
  };

  const FOCUS_PRESETS = useMemo(() => ({
    overview: { pos: [0.4, 4.7, 9.2], look: [0.2, 1.4, -0.4] },
    freezer: { pos: [-3.2, 2.5, 1.2], look: [-5.4, 1.6, -2.8] },
    centrifuge: { pos: [-2.6, 2.35, 1.2], look: [-2.6, 1.35, -1.2] },
    liquid: { pos: [0.4, 2.45, 1.7], look: [0.4, 1.5, -1.1] },
    robot: { pos: [3.6, 2.6, 1.6], look: [3.6, 1.45, -1.2] },
    hood: { pos: [3.8, 2.5, 0.2], look: [5.6, 1.5, -3.5] },
    assembly: { pos: [-1.8, 2.25, 4.7], look: [-1.8, 1.45, 2.35] },
    vortex: { pos: [0.5, 2.15, 4.5], look: [0.5, 1.35, 2.35] },
    microscope: { pos: [2.7, 2.25, 4.7], look: [2.7, 1.35, 2.35] },
  }), []);

  useEffect(() => {
    if (microscopeMode) return;
    const preset = FOCUS_PRESETS[focusTarget] || FOCUS_PRESETS.overview;
    gsap.to(camera.position, {
      x: preset.pos[0],
      y: preset.pos[1],
      z: preset.pos[2],
      duration: 0.9,
      ease: 'power3.inOut',
      onUpdate: () => invalidate(),
    });
    if (controlsRef?.current) {
      gsap.to(controlsRef.current.target, {
        x: preset.look[0],
        y: preset.look[1],
        z: preset.look[2],
        duration: 0.9,
        ease: 'power3.inOut',
        onUpdate: () => {
          controlsRef.current?.update();
          invalidate();
        },
      });
    }
  }, [focusTarget, microscopeMode, camera, controlsRef, invalidate, FOCUS_PRESETS]);

  if (microscopeMode) {
    return (
      <MicroscopicWorld
        onExit={() => {
          setMicroscopeMode(false);
          onFocusChange?.('overview');
          onStatus?.('Returned to main laboratory — click any instrument to operate it');
        }}
      />
    );
  }

  const showPins = focusTarget === 'overview';

  return (
    <group>
      <LabArchitecture telemetry={telemetry} />
      <CryoFreezerUnit showPin={showPins} onStatus={onStatus} onFocus={onFocusChange} onTelemetry={updateTelemetry} />
      <CentrifugeUnit showPin={showPins} onStatus={onStatus} onFocus={onFocusChange} onTelemetry={updateTelemetry} />
      <LiquidTransferBench showPin={showPins} onStatus={onStatus} onFocus={onFocusChange} />
      <RoboticArmUnit showPin={showPins} onStatus={onStatus} onFocus={onFocusChange} />
      <FumeHoodUnit showPin={showPins} onStatus={onStatus} onFocus={onFocusChange} onTelemetry={updateTelemetry} />
      <AssemblyBench showPin={showPins} onStatus={onStatus} onFocus={onFocusChange} onTelemetry={updateTelemetry} />
      <VortexMixerUnit showPin={showPins} onStatus={onStatus} onFocus={onFocusChange} />
      <MicroscopeBench showPin={showPins} onStatus={onStatus} onEnterMicroscope={() => setMicroscopeMode(true)} />
      <ContactShadows position={[0, 0.01, 0]} opacity={0.35} scale={17} blur={2.4} />
    </group>
  );
}
