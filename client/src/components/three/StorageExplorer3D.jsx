/**
 * 3D storage explorer.
 *
 *   Room view     → freezers stand in the room, each with a fill gauge
 *   Freezer view  → the door swings open; shelves, racks and boxes inside
 *   Box view      → the box slides out onto the floor with every tube in its slot;
 *                   click a tube to open the sample
 *
 * Navigation also works without the 3D scene: breadcrumb + chips in the overlay
 * (keyboard accessible), and the 2D grid on the Storage page stays available.
 * Data: GET /api/storage/scene (one request for the whole hierarchy).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CameraControls, ContactShadows, Html, RoundedBox } from '@react-three/drei';
import { ChevronRight, RotateCcw, Box as BoxIcon, Building2, Snowflake } from 'lucide-react';
import { api } from '../../services/api';
import { Canvas3D, StudioLights, useSceneColors, useReducedMotion, useDamped, useHoverCursor } from './core';
import CryoBoxModel, { boxSize } from './CryoBoxModel';
import { IconButton, LoadingState, Alert, Dot, Button } from '../ui';
import { sampleTypeTone } from '../../lib/statusStyles';

/* ---------------- dimensions ---------------- */
const UPRIGHT = { w: 2.4, h: 4.2, d: 2.0 };
const CHEST = { w: 3.4, h: 1.5, d: 2.0 };
const WALL = 0.08;
const PLINTH = 0.16;
const GAP = 1.5;
const PULL_OUT = 3.4; // how far in front of the freezer a box is placed in box view (clear of the open door)
const BOX_TARGET_WIDTH = 3.4;

const dimsFor = (freezer) => (freezer.layout?.style === 'chest' ? CHEST : UPRIGHT);

/* Lay freezers out in a row, centred on x = 0 */
function layoutFreezers(freezers) {
  const widths = freezers.map((f) => dimsFor(f).w);
  const total = widths.reduce((s, w) => s + w, 0) + GAP * Math.max(0, freezers.length - 1);
  let x = -total / 2;
  return freezers.map((f, i) => {
    const cx = x + widths[i] / 2;
    x += widths[i] + GAP;
    return { freezer: f, x: cx, dims: dimsFor(f) };
  });
}

/* All boxes of a freezer, in shelf → rack → box order, with their 3D slot inside the cabinet */
function layoutInterior(freezer, dims) {
  const shelves = freezer.children.filter((c) => c.type === 'shelf');
  const innerW = dims.w - WALL * 2 - 0.16;
  const bottom = PLINTH + WALL;
  const innerH = dims.h - bottom - WALL;
  const n = Math.max(shelves.length, 1);
  const bandH = innerH / n;
  const items = [];
  const shelfPlates = [];

  shelves.forEach((shelf, si) => {
    // Top shelf first, like reading a real freezer
    const y0 = bottom + (n - 1 - si) * bandH;
    shelfPlates.push({ id: shelf._id, y: y0, name: shelf.name });
    const racks = shelf.children.filter((c) => c.type === 'rack');
    const m = Math.max(racks.length, 1);
    const rackW = innerW / m;
    racks.forEach((rack, ri) => {
      const rx = -innerW / 2 + rackW * (ri + 0.5);
      const boxes = rack.children.filter((c) => c.type === 'box');
      const k = Math.max(boxes.length, 1);
      const rackH = bandH * 0.78;
      const bh = Math.min(0.34, (rackH - 0.08) / k);
      items.push({ kind: 'rack', id: rack._id, x: rx, y: y0 + 0.04 + rackH / 2, w: rackW * 0.9, h: rackH, name: rack.name });
      boxes.forEach((box, bi) => {
        items.push({
          kind: 'box',
          id: box._id,
          box,
          shelf,
          rack,
          x: rx,
          y: y0 + 0.08 + bh * (bi + 0.5) + bi * 0.02,
          w: rackW * 0.78,
          h: bh,
        });
      });
    });
  });

  return { items, shelfPlates, bandH };
}

/* ---------------- freezer ---------------- */

function Freezer({ entry, colors, focused, dimmed, reduced, onFocus, onBoxClick, selectedBoxId, hoveredBoxId, setHoveredBoxId, showLabel }) {
  const { freezer, x, dims } = entry;
  const isChest = freezer.layout?.style === 'chest';
  const [hovered, setHovered] = useState(false);
  useHoverCursor(hovered && !focused);
  const door = useRef();
  const open = useDamped(focused ? 1 : 0, { speed: 5, reduced });
  useFrame(() => {
    if (!door.current) return;
    if (isChest) door.current.rotation.x = -open.current * 1.5;
    else door.current.rotation.y = -open.current * 2.4; // ~137°, swung clear of the pulled-out box
  });

  const interior = useMemo(() => layoutInterior(freezer, dims), [freezer, dims]);
  const ratio = freezer.total ? freezer.used / freezer.total : 0;
  const { w, h, d } = dims;
  const bodyMat = <meshStandardMaterial color={colors.body} roughness={0.55} metalness={0.08} transparent={dimmed} opacity={dimmed ? 0.35 : 1} />;

  return (
    <group
      position={[x, 0, 0]}
      onPointerOver={(e) => { if (!focused) { e.stopPropagation(); setHovered(true); } }}
      onPointerOut={() => setHovered(false)}
      onClick={(e) => { if (!focused) { e.stopPropagation(); onFocus(freezer); } }}
    >
      {/* Plinth */}
      <mesh position={[0, PLINTH / 2, 0]}>
        <boxGeometry args={[w * 0.94, PLINTH, d * 0.94]} />
        <meshStandardMaterial color={colors.isDark ? '#0b1120' : '#cbd5e1'} roughness={0.8} />
      </mesh>

      {/* Cabinet: back, sides, top, bottom (open at the front) */}
      <mesh position={[0, h / 2 + PLINTH / 2, -d / 2 + WALL / 2]}><boxGeometry args={[w, h - PLINTH, WALL]} />{bodyMat}</mesh>
      <mesh position={[-w / 2 + WALL / 2, h / 2 + PLINTH / 2, 0]}><boxGeometry args={[WALL, h - PLINTH, d]} />{bodyMat}</mesh>
      <mesh position={[w / 2 - WALL / 2, h / 2 + PLINTH / 2, 0]}><boxGeometry args={[WALL, h - PLINTH, d]} />{bodyMat}</mesh>
      <mesh position={[0, h - WALL / 2, 0]}><boxGeometry args={[w, WALL, d]} />{bodyMat}</mesh>
      <mesh position={[0, PLINTH + WALL / 2, 0]}><boxGeometry args={[w, WALL, d]} />{bodyMat}</mesh>
      {/* Interior lining */}
      <mesh position={[0, h / 2 + PLINTH / 2, -d / 2 + WALL + 0.002]}>
        <planeGeometry args={[w - WALL * 2, h - PLINTH - WALL * 2]} />
        <meshStandardMaterial color={colors.interior} roughness={0.9} />
      </mesh>

      {/* Shelves, racks and boxes: only drawn when the freezer is open */}
      {focused && !isChest && (
        <group>
          {interior.shelfPlates.map((s) => (
            <mesh key={s.id} position={[0, s.y, 0.05]}>
              <boxGeometry args={[w - WALL * 2 - 0.04, 0.04, d - 0.3]} />
              <meshStandardMaterial color={colors.isDark ? '#334155' : '#cbd5e1'} roughness={0.4} metalness={0.4} />
            </mesh>
          ))}
          {interior.items.map((it) =>
            it.kind === 'rack' ? (
              <RackFrame key={it.id} position={[it.x, it.y, 0]} size={[it.w, it.h, d * 0.72]} color={colors.isDark ? '#64748b' : '#94a3b8'} />
            ) : (
              <InteriorBox
                key={it.id}
                item={it}
                depth={d * 0.66}
                colors={colors}
                selected={selectedBoxId === it.id}
                hovered={hoveredBoxId === it.id}
                setHovered={setHoveredBoxId}
                onClick={onBoxClick}
                reduced={reduced}
              />
            )
          )}
          {interior.items.length === 0 && (
            <Html position={[0, h / 2, 0]} center distanceFactor={7} style={{ pointerEvents: 'none' }}>
              <div className="whitespace-nowrap rounded-md bg-white/90 border border-slate-200 px-2 py-1 text-xs text-slate-500">No boxes in this freezer yet</div>
            </Html>
          )}
        </group>
      )}

      {/* Door (upright: hinge on the left; chest: lid hinged at the back) */}
      {isChest ? (
        <group ref={door} position={[0, h, -d / 2]}>
          <RoundedBox args={[w, 0.12, d]} radius={0.05} position={[0, 0.06, d / 2]}>
            <meshStandardMaterial color={colors.body} roughness={0.45} metalness={0.1} emissive={hovered ? colors.brand : '#000'} emissiveIntensity={hovered ? 0.06 : 0} />
          </RoundedBox>
        </group>
      ) : (
        <group ref={door} position={[-w / 2, 0, d / 2]}>
          <RoundedBox args={[w, h - PLINTH, 0.12]} radius={0.06} position={[w / 2, h / 2 + PLINTH / 2, 0.06]}>
            <meshStandardMaterial color={colors.body} roughness={0.45} metalness={0.1} emissive={hovered ? colors.brand : '#000'} emissiveIntensity={hovered ? 0.06 : 0} />
          </RoundedBox>
          {/* Handle */}
          <RoundedBox args={[0.08, 1.1, 0.08]} radius={0.03} position={[w - 0.22, h * 0.58, 0.17]}>
            <meshStandardMaterial color={colors.isDark ? '#94a3b8' : '#64748b'} roughness={0.3} metalness={0.7} />
          </RoundedBox>
          {/* Display panel with status light */}
          <mesh position={[w / 2, h - 0.42, 0.125]}>
            <planeGeometry args={[0.9, 0.3]} />
            <meshStandardMaterial color="#0b1120" roughness={0.3} />
          </mesh>
          <mesh position={[w / 2 + 0.32, h - 0.42, 0.13]}>
            <circleGeometry args={[0.04, 16]} />
            <meshStandardMaterial color={colors.success} emissive={colors.success} emissiveIntensity={0.8} />
          </mesh>
          {/* Fill gauge */}
          <mesh position={[w / 2, h - 0.72, 0.125]}>
            <planeGeometry args={[w * 0.6, 0.06]} />
            <meshStandardMaterial color={colors.isDark ? '#334155' : '#cbd5e1'} />
          </mesh>
          <mesh position={[w / 2 - (w * 0.6) / 2 + (w * 0.6 * Math.max(ratio, 0.02)) / 2, h - 0.72, 0.127]}>
            <planeGeometry args={[w * 0.6 * Math.max(ratio, 0.02), 0.06]} />
            <meshStandardMaterial color={colors.brand} />
          </mesh>
        </group>
      )}

      {showLabel && (
        <Html position={[0, h + 0.45, 0]} center distanceFactor={9} style={{ pointerEvents: 'none' }}>
          <div className={`whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-center shadow-sm transition-colors ${hovered ? 'bg-white border-slate-300' : 'bg-white border-slate-200'}`}>
            <div className="text-xs font-semibold text-slate-900 max-w-[200px] truncate">{freezer.name}</div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              {freezer.temperature ? `${freezer.temperature} · ` : ''}{freezer.used}/{freezer.total} slots
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}

/* Rack drawn as clean outline edges (no diagonal wireframe triangles) */
function RackFrame({ position, size, color }) {
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(...size)), [size[0], size[1], size[2]]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => edges.dispose(), [edges]);
  return (
    <lineSegments position={position} geometry={edges}>
      <lineBasicMaterial color={color} transparent opacity={0.6} />
    </lineSegments>
  );
}

/* A storage box sitting in a rack inside the open freezer */
function InteriorBox({ item, depth, colors, selected, hovered, setHovered, onClick, reduced }) {
  const ref = useRef();
  useHoverCursor(hovered);
  const out = useDamped(hovered || selected ? 0.22 : 0, { speed: 10, reduced });
  useFrame(() => { if (ref.current) ref.current.position.z = 0.1 + out.current; });
  const ratio = item.box.total ? item.box.used / item.box.total : 0;
  return (
    <group
      ref={ref}
      position={[item.x, item.y, 0.1]}
      onPointerOver={(e) => { e.stopPropagation(); setHovered(item.id); }}
      onPointerOut={() => setHovered(null)}
      onClick={(e) => { e.stopPropagation(); onClick(item.box); }}
    >
      <RoundedBox args={[item.w, item.h, depth]} radius={0.03}>
        <meshStandardMaterial color={selected ? colors.brand : colors.isDark ? '#cbd5e1' : '#ffffff'} roughness={0.6} />
      </RoundedBox>
      {/* front label strip shows how full the box is */}
      <mesh position={[0, 0, depth / 2 + 0.002]}>
        <planeGeometry args={[item.w * 0.8, Math.min(0.06, item.h * 0.25)]} />
        <meshStandardMaterial color={colors.isDark ? '#334155' : '#e2e8f0'} />
      </mesh>
      <mesh position={[-item.w * 0.4 + (item.w * 0.8 * Math.max(ratio, 0.03)) / 2, 0, depth / 2 + 0.004]}>
        <planeGeometry args={[item.w * 0.8 * Math.max(ratio, 0.03), Math.min(0.06, item.h * 0.25)]} />
        <meshStandardMaterial color={selected ? '#ffffff' : colors.brand} />
      </mesh>
      {hovered && (
        <Html position={[0, item.h / 2 + 0.25, depth / 2]} center distanceFactor={6} style={{ pointerEvents: 'none' }}>
          <div className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs shadow-lg">
            <div className="font-medium text-slate-900">{item.box.name}</div>
            <div className="text-[11px] text-slate-500">{item.box.used}/{item.box.total} slots · click to open</div>
          </div>
        </Html>
      )}
    </group>
  );
}

/* The selected box, pulled out of the freezer onto the floor */
function PulledBox({ entry, box, colors, reduced, onTubeClick }) {
  const group = useRef();
  const t = useDamped(1, { speed: 6, reduced });
  const { width } = boxSize(box.rows, box.cols);
  const s = BOX_TARGET_WIDTH / width;
  const z1 = entry.dims.d / 2 + PULL_OUT;
  useFrame(() => {
    if (!group.current) return;
    const k = t.current;
    group.current.position.z = 0 + (z1 - 0) * k;
    group.current.position.y = 1.5 * (1 - k);
    group.current.scale.setScalar(s * (0.35 + 0.65 * k));
  });
  return (
    <group ref={group} position={[entry.x, 1.5, 0]} scale={s * 0.35}>
      <CryoBoxModel
        rows={box.rows}
        cols={box.cols}
        tubes={box.tubes}
        colors={colors}
        interactive
        onTubeClick={onTubeClick}
        showLabels
        reduced={reduced}
      />
    </group>
  );
}

/* ---------------- camera rig ---------------- */

function CameraRig({ controlsRef, view, layout, reduced }) {
  useEffect(() => {
    const c = controlsRef.current;
    if (!c) return;
    const animate = !reduced;
    if (view.level === 'room') {
      const span = layout.length ? Math.abs(layout[layout.length - 1].x - layout[0].x) + 3 : 4;
      const dist = 7 + span * 0.85;
      c.setLookAt(0, 5.2, dist, 0, 1.7, 0, animate);
      return;
    }
    const entry = layout.find((e) => e.freezer._id === view.freezerId);
    if (!entry) return;
    const { x, dims } = entry;
    if (view.level === 'freezer') {
      // Far enough back to see the whole open cabinet, slightly off-axis for depth
      c.setLookAt(x + 1.8, dims.h * 0.66, dims.d / 2 + 9.6, x, dims.h * 0.45, 0, animate);
    } else if (view.level === 'box') {
      const z = dims.d / 2 + PULL_OUT;
      c.setLookAt(x, 5.4, z + 5.4, x, 0.1, z + 0.2, animate);
    }
  }, [controlsRef, view, layout, reduced]);
  return null;
}

/* ---------------- main component ---------------- */

export default function StorageExplorer3D({ onOpenSample, onSelectBox, selectedBoxId, className = '' }) {
  const colors = useSceneColors();
  const reduced = useReducedMotion();
  const controlsRef = useRef();

  const [scene, setScene] = useState(null);
  const [error, setError] = useState('');
  const [roomId, setRoomId] = useState(null);
  const [view, setView] = useState({ level: 'room' });
  const [hoveredBoxId, setHoveredBoxId] = useState(null);

  const load = useCallback(async () => {
    try {
      setError('');
      const data = await api.getStorageScene();
      setScene(data);
      setRoomId((prev) => prev || data.rooms.find((r) => r.children.some((c) => c.type === 'freezer'))?._id || data.rooms[0]?._id || null);
    } catch (err) {
      setError(err.message || 'Could not load the storage layout.');
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const rooms = scene?.rooms || [];
  const room = rooms.find((r) => r._id === roomId) || null;
  const freezers = useMemo(() => (room ? room.children.filter((c) => c.type === 'freezer') : []), [room]);
  const layout = useMemo(() => layoutFreezers(freezers), [freezers]);

  // Index: boxId -> { box, freezerId, roomId }, for syncing with the 2D view
  const boxIndex = useMemo(() => {
    const idx = {};
    const walk = (node, ctx) => {
      if (node.type === 'box') idx[node._id] = { box: node, ...ctx };
      node.children?.forEach((c) => walk(c, node.type === 'freezer' ? { ...ctx, freezerId: node._id } : ctx));
    };
    rooms.forEach((r) => walk(r, { roomId: r._id }));
    return idx;
  }, [rooms]);

  const focusedEntry = layout.find((e) => e.freezer._id === view.freezerId) || null;
  const focusedBox = view.level === 'box' ? boxIndex[view.boxId]?.box : null;

  const goRoom = () => setView({ level: 'room' });
  const goFreezer = (freezer) => setView({ level: 'freezer', freezerId: freezer._id });
  const goBox = (box) => {
    const info = boxIndex[box._id];
    if (!info) return;
    if (info.roomId !== roomId) setRoomId(info.roomId);
    setView({ level: 'box', freezerId: info.freezerId, boxId: box._id });
    onSelectBox?.(box._id);
  };

  // Follow box changes made in the 2D view (but not on first render)
  const firstSync = useRef(true);
  useEffect(() => {
    if (firstSync.current) { firstSync.current = false; return; }
    if (!selectedBoxId || selectedBoxId === view.boxId) return;
    const info = boxIndex[selectedBoxId];
    if (info) {
      if (info.roomId !== roomId) setRoomId(info.roomId);
      setView({ level: 'box', freezerId: info.freezerId, boxId: selectedBoxId });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBoxId]);

  const resetView = () => {
    setView({ level: 'room' });
    // Same level again (already in room view) still needs a camera reset
    requestAnimationFrame(() => {
      const c = controlsRef.current;
      if (!c) return;
      const span = layout.length ? Math.abs(layout[layout.length - 1].x - layout[0].x) + 3 : 4;
      c.setLookAt(0, 5.2, 7 + span * 0.85, 0, 1.7, 0, !reduced);
    });
  };

  const typesInBox = useMemo(() => {
    if (!focusedBox) return [];
    const counts = {};
    focusedBox.tubes.forEach((t) => { counts[t.type] = (counts[t.type] || 0) + 1; });
    return Object.entries(counts);
  }, [focusedBox]);

  const freezerBoxes = useMemo(() => {
    if (!focusedEntry) return [];
    return layoutInterior(focusedEntry.freezer, focusedEntry.dims).items.filter((i) => i.kind === 'box').map((i) => i.box);
  }, [focusedEntry]);

  if (error) {
    return (
      <div className={className}>
        <Alert tone="danger" title="3D view unavailable" action={<Button size="sm" onClick={load}>Retry</Button>}>{error}</Alert>
      </div>
    );
  }
  if (!scene) return <LoadingState label="Building the 3D storage view…" className={className} />;

  const fallback = (
    <div className="h-full flex items-center justify-center p-6">
      <Alert tone="info" title="3D isn't supported in this browser">Use the 2D view to browse storage.</Alert>
    </div>
  );

  return (
    <div className={`relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50 ${className}`}>
      <Canvas3D
        className="absolute inset-0"
        role="application"
        ariaLabel="3D storage explorer. Use the breadcrumb and buttons above and below the scene to navigate with the keyboard."
        frameloop="demand"
        camera={{ position: [0, 5.2, 12], fov: 38 }}
        fallback={fallback}
        canvasProps={{ onPointerMissed: () => setHoveredBoxId(null) }}
      >
        <StudioLights isDark={colors.isDark} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]}>
          <circleGeometry args={[40, 64]} />
          <meshStandardMaterial color={colors.isDark ? '#0e1626' : '#eef2f7'} roughness={1} />
        </mesh>

        {layout.map((entry) => (
          <Freezer
            key={entry.freezer._id}
            entry={entry}
            colors={colors}
            reduced={reduced}
            focused={view.level !== 'room' && view.freezerId === entry.freezer._id}
            dimmed={view.level !== 'room' && view.freezerId !== entry.freezer._id}
            showLabel={view.level === 'room'}
            onFocus={goFreezer}
            onBoxClick={goBox}
            selectedBoxId={view.boxId}
            hoveredBoxId={hoveredBoxId}
            setHoveredBoxId={setHoveredBoxId}
          />
        ))}

        {focusedEntry && focusedBox && (
          <PulledBox key={focusedBox._id} entry={focusedEntry} box={focusedBox} colors={colors} reduced={reduced} onTubeClick={(t) => onOpenSample?.(t)} />
        )}

        <ContactShadows position={[0, 0, 0]} opacity={colors.isDark ? 0.6 : 0.4} scale={40} blur={2.4} far={6} resolution={1024} />
        <CameraControls
          ref={controlsRef}
          makeDefault
          minDistance={2.5}
          maxDistance={30}
          minPolarAngle={0.15}
          maxPolarAngle={Math.PI / 2.15}
          smoothTime={0.55}
        />
        <CameraRig controlsRef={controlsRef} view={view} layout={layout} reduced={reduced} />
      </Canvas3D>

      {/* ---------- overlay: breadcrumb + actions ---------- */}
      <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2 pointer-events-none">
        <nav aria-label="3D location" className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-lg bg-white/90 border border-slate-200 px-1.5 py-1 shadow-sm backdrop-blur text-[13px]">
          <button type="button" onClick={goRoom} className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70 ${view.level === 'room' ? 'font-semibold text-slate-900' : 'text-slate-600'}`}>
            <Building2 className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            {room?.name || 'Storage'}
          </button>
          {focusedEntry && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />
              <button type="button" onClick={() => goFreezer(focusedEntry.freezer)} className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-slate-100 max-w-[220px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70 ${view.level === 'freezer' ? 'font-semibold text-slate-900' : 'text-slate-600'}`}>
                <Snowflake className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" aria-hidden="true" />
                <span className="truncate">{focusedEntry.freezer.name}</span>
              </button>
            </>
          )}
          {focusedBox && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />
              <span className="inline-flex items-center gap-1.5 px-2 py-1 font-semibold text-slate-900 max-w-[200px]" aria-current="location">
                <BoxIcon className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" aria-hidden="true" />
                <span className="truncate">{focusedBox.name}</span>
              </span>
            </>
          )}
        </nav>
        <div className="pointer-events-auto rounded-lg bg-white/90 border border-slate-200 shadow-sm backdrop-blur">
          <IconButton icon={RotateCcw} label="Reset view" onClick={resetView} />
        </div>
      </div>

      {/* ---------- overlay: level-specific chips (keyboard navigation) ---------- */}
      <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-end justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto max-w-full rounded-lg bg-white/90 border border-slate-200 shadow-sm backdrop-blur px-2 py-1.5">
          {view.level === 'room' && (
            <div className="flex flex-wrap items-center gap-1.5">
              {rooms.length > 1 && rooms.map((r) => (
                <button key={r._id} type="button" onClick={() => { setRoomId(r._id); setView({ level: 'room' }); }} aria-pressed={r._id === roomId}
                  className={`h-7 px-2.5 rounded-full text-xs font-medium border transition-colors ${r._id === roomId ? 'bg-slate-900 text-slate-50 border-slate-900' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'}`}>
                  {r.name}
                </button>
              ))}
              {rooms.length > 1 && <span className="w-px h-5 bg-slate-200 mx-0.5" aria-hidden="true" />}
              {freezers.length === 0 && <span className="text-xs text-slate-500 px-1">No freezers in this room yet</span>}
              {freezers.map((f) => (
                <button key={f._id} type="button" onClick={() => goFreezer(f)}
                  className="h-7 px-2.5 rounded-full text-xs font-medium border bg-white text-slate-700 border-slate-200 hover:border-slate-300 inline-flex items-center gap-1.5">
                  <Snowflake className="w-3 h-3 text-slate-400" aria-hidden="true" />
                  <span className="max-w-[180px] truncate">{f.name}</span>
                </button>
              ))}
            </div>
          )}
          {view.level === 'freezer' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-500 px-1">Boxes:</span>
              {freezerBoxes.length === 0 && <span className="text-xs text-slate-400">none yet</span>}
              {freezerBoxes.map((b) => (
                <button key={b._id} type="button" onClick={() => goBox(b)}
                  className="h-7 px-2.5 rounded-full text-xs font-medium border bg-white text-slate-700 border-slate-200 hover:border-slate-300 inline-flex items-center gap-1.5">
                  <BoxIcon className="w-3 h-3 text-slate-400" aria-hidden="true" />
                  <span className="max-w-[160px] truncate">{b.name}</span>
                  <span className="text-slate-400 tabular-nums">{b.used}/{b.total}</span>
                </button>
              ))}
            </div>
          )}
          {view.level === 'box' && focusedBox && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
              <span className="tabular-nums">{focusedBox.used}/{focusedBox.total} slots</span>
              {typesInBox.map(([type, n]) => (
                <span key={type} className="inline-flex items-center gap-1.5"><Dot tone={sampleTypeTone(type)} />{type} <span className="text-slate-400">{n}</span></span>
              ))}
              {focusedBox.tubes.length > 0 && (
                <span className="text-slate-400">· Tubes:</span>
              )}
              {focusedBox.tubes.map((t) => (
                <button key={t._id} type="button" onClick={() => onOpenSample?.(t)} className="font-mono text-[11px] px-1.5 py-0.5 rounded border border-slate-200 hover:border-slate-300 bg-white">
                  {t.position}
                </button>
              ))}
            </div>
          )}
        </div>
        <p className="hidden md:block text-[11px] text-slate-500 bg-white/80 rounded-md px-2 py-1 border border-slate-200">
          {view.level === 'room' ? 'Click a freezer to open it' : view.level === 'freezer' ? 'Click a box to pull it out' : 'Click a tube to open the sample'} · drag to orbit · scroll to zoom
        </p>
      </div>
    </div>
  );
}
