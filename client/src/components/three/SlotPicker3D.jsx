/**
 * 3D slot picker for the register / edit sample form (step 2, "Where").
 *
 * Shows the selected box with its existing tubes; click a free slot to pick it.
 *  - Free slot:     subtle ring + pointer cursor on hover, click to select (click again to clear)
 *  - Selected slot: a brand-coloured ghost tube standing in it
 *  - Occupied slot: not selectable; hover shows the sample ID and type
 *
 * Keyboard users use the 2D grid or the typed slot input in the form; this view
 * is pointer-only and says so in a hint under the canvas.
 *
 * Props
 *  rows, cols: grid size
 *  cells:      [{ position: 'B3', isOccupied, sample: { _id, sampleId, type, name } }]
 *              (rows of { cells } are accepted too)
 *  selected:   position string like 'B3' ('' = none)
 *  onSelect:   (position | '') => void
 *  className:  wrapper classes
 *  fallback:   optional node shown instead of the canvas when WebGL isn't available
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { CameraControls, Html } from '@react-three/drei';
// camera-controls is drei's own dependency; used here only for its ACTION constants
import CameraControlsImpl from 'camera-controls';
import { Canvas3D, StudioLights, hasWebGL, useSceneColors, useReducedMotion } from './core';
import CryoBoxModel, { BOX_H, SLOT, boxSize, slotPosition } from './CryoBoxModel';

const ROW_LETTERS = 'ABCDEFGHIJKLMNOP';
const TUBE_SCALE = 0.62; // same as CryoBoxModel's tubes
const TUBE_BASE_Y = BOX_H - 0.55; // tubes sit sunk into the box, like CryoBoxModel's
const TUBE_TOP_Y = TUBE_BASE_Y + 2.5 * TUBE_SCALE;

// Default 3/4 view: about 50° down from vertical, turned slightly to the right
const POLAR = 0.9;
const AZIMUTH = 0.3;
const TARGET = new THREE.Vector3(0, BOX_H * 0.9, 0);

/** 'B3' -> { row: 1, col: 2 } (null when it isn't a valid slot name) */
function parsePosition(pos) {
  const m = /^([A-Z])(\d{1,2})$/.exec(String(pos || '').trim().toUpperCase());
  if (!m) return null;
  return { row: ROW_LETTERS.indexOf(m[1]), col: Number(m[2]) - 1 };
}

/**
 * Camera distance that fits the box (plus edge labels and tube tops) into the
 * viewport from the default direction, for the canvas' aspect ratio.
 */
function fitDistance(rows, cols, fov, aspect) {
  const { width, depth } = boxSize(rows, cols);
  const hx = width / 2 + 0.55;
  const hz = depth / 2 + 0.55;
  const dir = new THREE.Vector3(Math.sin(POLAR) * Math.sin(AZIMUTH), Math.cos(POLAR), Math.sin(POLAR) * Math.cos(AZIMUTH)).normalize();
  const forward = dir.clone().negate();
  const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(right, forward).normalize();
  const tanV = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const tanH = tanV * Math.max(aspect, 0.2);
  let dist = 0;
  const p = new THREE.Vector3();
  for (const x of [-hx, hx]) {
    for (const y of [0, TUBE_TOP_Y + 0.15]) {
      for (const z of [-hz, hz]) {
        p.set(x, y, z).sub(TARGET);
        const depthToCam = p.dot(dir);
        dist = Math.max(dist, depthToCam + Math.abs(p.dot(right)) / tanH, depthToCam + Math.abs(p.dot(up)) / tanV);
      }
    }
  }
  // The corner-based fit is conservative (tube tops are only at a few slots), so trim it
  return dist * 0.86;
}

/* ---------------- ghost tube for the selected slot ---------------- */

let ghostGeometries = null;
function ghostGeometry() {
  if (ghostGeometries) return ghostGeometries;
  // Same outline as TubeModel (radius 0.5, body 2.0 tall, cap 0.5)
  const profile = [[0, 0], [0.12, 0.02], [0.26, 0.08], [0.38, 0.18], [0.46, 0.32], [0.5, 0.5], [0.5, 2.0]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  ghostGeometries = {
    body: new THREE.LatheGeometry(profile, 32),
    cap: new THREE.CylinderGeometry(0.56, 0.56, 0.5, 32),
  };
  return ghostGeometries;
}

function GhostTube({ x, z, color, reduced }) {
  const group = useRef();
  const { invalidate } = useThree();
  const g = ghostGeometry();
  // Drops gently into the slot (instantly with reduced motion)
  const startY = reduced ? TUBE_BASE_Y : TUBE_BASE_Y + 0.9;
  useEffect(() => { invalidate(); }, [x, z, invalidate]);
  useFrame((_, dt) => {
    const obj = group.current;
    if (!obj) return;
    const cur = obj.position.y;
    if (reduced || Math.abs(cur - TUBE_BASE_Y) < 0.001) { obj.position.y = TUBE_BASE_Y; return; }
    obj.position.y = cur + (TUBE_BASE_Y - cur) * (1 - Math.exp(-10 * Math.min(dt, 0.05)));
    invalidate();
  });
  return (
    <group ref={group} position={[x, startY, z]} scale={TUBE_SCALE}>
      <mesh geometry={g.body} renderOrder={4}>
        <meshStandardMaterial color={color} roughness={0.3} transparent opacity={0.45} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={g.cap} position={[0, 2.25, 0]} renderOrder={4}>
        <meshStandardMaterial color={color} roughness={0.45} transparent opacity={0.45} depthWrite={false} />
      </mesh>
    </group>
  );
}

function SlotRing({ x, z, color, opacity }) {
  return (
    <mesh position={[x, BOX_H + 0.012, z]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
      <ringGeometry args={[SLOT * 0.33, SLOT * 0.42, 48]} />
      <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} />
    </mesh>
  );
}

/* ---------------- scene ---------------- */

function Scene({ rows, cols, slots, selected, onSelect, colors, reduced }) {
  const controlsRef = useRef();
  const { size, camera, gl } = useThree();
  const [hover, setHover] = useState(null); // { pos, taken }

  const fit = useMemo(
    () => fitDistance(rows, cols, camera.fov || 35, size.width / Math.max(size.height, 1)),
    [rows, cols, camera.fov, size.width, size.height]
  );

  // Frame the box from the default 3/4 view (again when the canvas or box size changes)
  useEffect(() => {
    const c = controlsRef.current;
    if (!c) return;
    const pos = new THREE.Vector3().setFromSphericalCoords(fit, POLAR, AZIMUTH).add(TARGET);
    c.setLookAt(pos.x, pos.y, pos.z, TARGET.x, TARGET.y, TARGET.z, false);
  }, [fit]);

  // Pointer cursor over free slots, "not allowed" over occupied tubes
  useEffect(() => {
    const el = gl.domElement;
    el.style.cursor = hover ? (hover.taken ? 'not-allowed' : 'pointer') : '';
    return () => { el.style.cursor = ''; };
  }, [hover, gl]);

  const tubes = useMemo(
    () => slots.filter((s) => s.taken).map((s) => ({
      _id: `slot-${s.pos}`,
      sampleId: s.sample?.sampleId,
      name: s.sample?.name,
      type: s.sample?.type,
      position: s.pos,
      row: s.row,
      col: s.col,
    })),
    [slots]
  );

  const sel = slots.find((s) => s.pos === selected && !s.taken) || null;
  const hovered = hover ? slots.find((s) => s.pos === hover.pos) : null;

  // Where the pointer went down, read straight from the canvas. CameraControls stops
  // pointerdown from reaching react-three-fiber, so r3f's own `e.delta` isn't reliable here.
  const downAt = useRef(null);
  useEffect(() => {
    const el = gl.domElement;
    const onDown = (ev) => { downAt.current = { x: ev.clientX, y: ev.clientY }; };
    el.addEventListener('pointerdown', onDown, true);
    return () => el.removeEventListener('pointerdown', onDown, true);
  }, [gl]);

  const enter = (s) => (e) => { e.stopPropagation(); setHover({ pos: s.pos, taken: s.taken }); };
  const leave = (s) => (e) => { e.stopPropagation(); setHover((h) => (h && h.pos === s.pos ? null : h)); };
  const click = (s) => (e) => {
    e.stopPropagation();
    if (s.taken) return; // occupied tubes can't be picked
    const d = downAt.current;
    const moved = d ? Math.hypot(e.nativeEvent.clientX - d.x, e.nativeEvent.clientY - d.y) : 0;
    if (moved > 6) return; // the end of an orbit drag, not a click
    onSelect?.(s.pos === selected ? '' : s.pos);
  };

  return (
    <>
      <StudioLights isDark={colors.isDark} />

      <CryoBoxModel rows={rows} cols={cols} tubes={tubes} colors={colors} showLabels labelScale={fit * 0.6} reduced={reduced} />

      {/* Click / hover targets (invisible). Occupied tubes stop the ray, so a tube in front
          never lets a click fall through to a free slot behind it. */}
      {slots.map((s) => {
        const [x, , z] = slotPosition(s.row, s.col, rows, cols);
        if (s.taken) {
          const h = TUBE_TOP_Y - BOX_H + 0.05;
          return (
            <mesh key={s.pos} position={[x, BOX_H + h / 2, z]} onPointerOver={enter(s)} onPointerOut={leave(s)} onClick={click(s)}>
              <cylinderGeometry args={[SLOT * 0.32, SLOT * 0.32, h, 12]} />
              <meshBasicMaterial visible={false} />
            </mesh>
          );
        }
        // The selected slot's target is taller so it also covers the ghost tube
        const h = s.pos === sel?.pos ? TUBE_TOP_Y - BOX_H + 0.05 : 0.45;
        return (
          <mesh key={s.pos} position={[x, BOX_H + h / 2, z]} onPointerOver={enter(s)} onPointerOut={leave(s)} onClick={click(s)}>
            <cylinderGeometry args={[SLOT * 0.45, SLOT * 0.45, h, 12]} />
            <meshBasicMaterial visible={false} />
          </mesh>
        );
      })}

      {hovered && !hovered.taken && hovered.pos !== sel?.pos && (() => {
        const [x, , z] = slotPosition(hovered.row, hovered.col, rows, cols);
        return <SlotRing x={x} z={z} color={colors.brand} opacity={0.5} />;
      })()}

      {sel && (() => {
        const [x, , z] = slotPosition(sel.row, sel.col, rows, cols);
        return (
          <>
            <SlotRing x={x} z={z} color={colors.brand} opacity={0.9} />
            <GhostTube key={sel.pos} x={x} z={z} color={colors.brand} reduced={reduced} />
          </>
        );
      })()}

      {hovered && hovered.taken && (() => {
        const [x, , z] = slotPosition(hovered.row, hovered.col, rows, cols);
        return (
          <Html position={[x, TUBE_TOP_Y + 0.35, z]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
            <div className="whitespace-nowrap rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] leading-tight shadow-md">
              <div className="font-mono text-slate-900">{hovered.pos} · {hovered.sample?.sampleId || 'Occupied'}</div>
              <div className="text-slate-500">{hovered.sample?.type || 'Sample'} · occupied</div>
            </div>
          </Html>
        );
      })()}

      <CameraControls
        ref={controlsRef}
        makeDefault
        minDistance={fit * 0.6}
        maxDistance={fit * 1.3}
        minPolarAngle={0.15}
        maxPolarAngle={1.2}
        minAzimuthAngle={-1.1}
        maxAzimuthAngle={1.1}
        truckSpeed={0}
        // Drag to turn only: the mouse wheel keeps scrolling the form instead of zooming
        mouseButtons={{ left: CameraControlsImpl.ACTION.ROTATE, middle: CameraControlsImpl.ACTION.NONE, right: CameraControlsImpl.ACTION.NONE, wheel: CameraControlsImpl.ACTION.NONE }}
        smoothTime={reduced ? 0.0001 : 0.3}
        draggingSmoothTime={reduced ? 0.0001 : 0.12}
      />
    </>
  );
}

/* ---------------- public component ---------------- */

export default function SlotPicker3D({ rows, cols, cells = [], selected = '', onSelect, className = '', fallback }) {
  const colors = useSceneColors();
  const reduced = useReducedMotion();
  const [webgl] = useState(hasWebGL);

  // Normalise cells to { pos, row, col, taken, sample } inside the grid
  const slots = useMemo(() => {
    const flat = cells.flatMap((c) => (Array.isArray(c?.cells) ? c.cells : [c]));
    return flat
      .map((c) => {
        const pos = String(c?.position || '').toUpperCase();
        const rc = parsePosition(pos);
        if (!rc || rc.row < 0 || rc.row >= rows || rc.col < 0 || rc.col >= cols) return null;
        return { pos, ...rc, taken: Boolean(c.isOccupied), sample: c.sample || null };
      })
      .filter(Boolean);
  }, [cells, rows, cols]);

  const selectedUpper = String(selected || '').trim().toUpperCase();
  const freeCount = slots.filter((s) => !s.taken).length;
  const selectedFree = slots.some((s) => s.pos === selectedUpper && !s.taken);

  const note = (
    <p className="rounded-lg border border-dashed border-slate-200 px-4 py-3 text-[13px] text-slate-500">
      3D isn't available in this browser. Use the 2D grid or type a slot below.
    </p>
  );

  const ariaLabel =
    `3D view of the box: ${freeCount} of ${slots.length} slots free` +
    (selectedFree ? `, slot ${selectedUpper} selected` : ', no slot selected') +
    '. To choose a slot with the keyboard, switch to the 2D view or type a slot below.';

  return (
    <div className={className}>
      <Canvas3D
        className="relative w-full h-72 sm:h-80 overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
        ariaLabel={ariaLabel}
        frameloop="demand"
        camera={{ position: [0, 14, 14], fov: 35 }}
        fallback={fallback !== undefined ? <>{note}{fallback}</> : note}
      >
        <Scene rows={rows} cols={cols} slots={slots} selected={selectedUpper} onSelect={onSelect} colors={colors} reduced={reduced} />
      </Canvas3D>
      {webgl && (
        <p className="mt-2 text-xs text-slate-500">
          Click a free slot to pick it. Drag to turn the box. Using a keyboard? Switch to 2D or type a slot below.
        </p>
      )}
    </div>
  );
}
