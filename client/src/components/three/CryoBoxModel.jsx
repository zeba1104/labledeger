/**
 * Cryo storage box with a rows × cols slot grid and tubes in the occupied slots.
 * Used by the landing hero (decorative) and the storage explorer (interactive).
 *
 * The box is centred on the origin; its top surface is at y = BOX_H.
 * One slot = SLOT units; a tube is scaled to fit the slot.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBox, Html } from '@react-three/drei';
import TubeModel from './TubeModel';
import { useHoverCursor } from './core';

export const SLOT = 1.25;
export const BOX_H = 0.85;
const TUBE_SCALE = 0.72;
const TUBE_SINK = 0.36;
const ROW_LETTERS = 'ABCDEFGHIJKLMNOP';

export function boxSize(rows, cols) {
  return { width: cols * SLOT + 0.7, depth: rows * SLOT + 0.7 };
}

export function slotPosition(row, col, rows, cols) {
  return [(col - (cols - 1) / 2) * SLOT, BOX_H, (row - (rows - 1) / 2) * SLOT];
}

/* Empty slot holes, drawn as one instanced mesh (81–96 slots in one draw call) */
function SlotHoles({ rows, cols, occupied, color }) {
  const ref = useRef();
  const count = rows * cols;
  useEffect(() => {
    if (!ref.current) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    const s = new THREE.Vector3(1, 1, 1);
    let i = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const [x, , z] = slotPosition(r, c, rows, cols);
        const hidden = occupied.has(`${r}:${c}`);
        m.compose(new THREE.Vector3(x, BOX_H + 0.004, z), q, hidden ? new THREE.Vector3(0, 0, 0) : s);
        ref.current.setMatrixAt(i++, m);
      }
    }
    ref.current.instanceMatrix.needsUpdate = true;
  }, [rows, cols, occupied]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <circleGeometry args={[0.36, 24]} />
      <meshStandardMaterial color={color} roughness={0.9} />
    </instancedMesh>
  );
}

/* One interactive tube that lifts slightly on hover or when uncapped */
function BoxTube({ tube, rows, cols, color, glassColor, interactive, openOnClick, isOpen, hovered, selected, onHover, onClick, reduced }) {
  const group = useRef();
  const { invalidate } = useThree();
  const [x, y, z] = slotPosition(tube.row, tube.col, rows, cols);
  const lift = isOpen ? 0.68 : (hovered || selected ? 0.48 : 0);
  useEffect(() => { invalidate(); }, [lift, isOpen, invalidate]);
  useFrame((_, dt) => {
    if (!group.current) return;
    const cur = group.current.position.y;
    const target = y - TUBE_SINK + lift;
    if (reduced) { group.current.position.y = target; return; }
    const next = cur + (target - cur) * (1 - Math.exp(-12 * Math.min(dt, 0.05)));
    group.current.position.y = Math.abs(target - next) < 0.001 ? target : next;
    if (group.current.position.y !== target) invalidate();
  });

  const canPointer = interactive || openOnClick || Boolean(onClick);
  const handlers = canPointer
    ? {
        onPointerOver: (e) => { e.stopPropagation(); onHover?.(tube); },
        onPointerOut: (e) => { e.stopPropagation(); onHover?.(null); },
        onClick: (e) => { e.stopPropagation(); onClick?.(tube); },
      }
    : {};

  return (
    <group ref={group} position={[x, y - TUBE_SINK, z]} {...handlers}>
      <TubeModel
        scale={TUBE_SCALE}
        fill={0.62}
        color={color}
        glassColor={glassColor}
        highlight={hovered || selected || isOpen}
        open={isOpen}
        reduced={reduced}
      />
      {interactive && hovered && (
        <Html position={[0, 2.2, 0]} center distanceFactor={5} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs shadow-lg">
            <div className="font-mono text-[11px] text-slate-500">{tube.position} · {tube.sampleId}</div>
            <div className="font-medium text-slate-900 max-w-[220px] truncate">{tube.name}</div>
            <div className="text-[11px] text-slate-500">{tube.type} · click to open</div>
          </div>
        </Html>
      )}
    </group>
  );
}

/**
 * Props
 *  rows, cols:   grid size
 *  tubes:        [{ _id, sampleId, name, type, position, row, col }]
 *  colors:       from useSceneColors()
 *  interactive:  hover tooltips + click
 *  onTubeClick:  (tube) => void
 *  selectedId:   highlight one tube
 *  showLabels:   row letters / column numbers along the edges
 */
function EmptySlotTargets({ rows, cols, occupied, brandColor, onEmptySlotClick }) {
  const [hoveredSlot, setHoveredSlot] = useState(null);
  useHoverCursor(Boolean(hoveredSlot));

  const emptyCoords = useMemo(() => {
    const list = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!occupied.has(`${r}:${c}`)) list.push([r, c]);
      }
    }
    return list;
  }, [rows, cols, occupied]);

  return (
    <group>
      {emptyCoords.map(([r, c]) => {
        const key = `${r}:${c}`;
        const [x, , z] = slotPosition(r, c, rows, cols);
        const isHovered = hoveredSlot === key;
        return (
          <group key={key} position={[x, BOX_H + 0.012, z]}>
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              onPointerOver={(e) => { e.stopPropagation(); setHoveredSlot(key); }}
              onPointerOut={(e) => { e.stopPropagation(); setHoveredSlot(null); }}
              onClick={(e) => { e.stopPropagation(); onEmptySlotClick?.({ row: r, col: c }); }}
            >
              <circleGeometry args={[0.42, 24]} />
              <meshBasicMaterial
                color={brandColor}
                transparent
                opacity={isHovered ? 0.35 : 0.08}
                depthWrite={false}
              />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.32, 0.39, 24]} />
              <meshBasicMaterial
                color={brandColor}
                transparent
                opacity={isHovered ? 0.95 : 0.4}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export default function CryoBoxModel({ rows = 9, cols = 9, tubes = [], colors, interactive = false, openOnClick = false, highlightEmptySlots = false, onTubeClick, onEmptySlotClick, selectedId, showLabels = false, labelScale = 5, reduced = false, lidColor, ...groupProps }) {
  const [hoveredId, setHoveredId] = useState(null);
  const [openIds, setOpenIds] = useState(() => new Set());
  useHoverCursor((interactive || openOnClick || Boolean(onTubeClick)) && Boolean(hoveredId));
  const { width, depth } = boxSize(rows, cols);
  const placed = useMemo(() => tubes.filter((t) => t.row != null && t.col != null && t.row < rows && t.col < cols), [tubes, rows, cols]);
  const occupied = useMemo(() => new Set(placed.map((t) => `${t.row}:${t.col}`)), [placed]);

  const handleTubeClick = (tube) => {
    const key = tube._id || `${tube.row}:${tube.col}`;
    if (openOnClick) {
      setOpenIds((prev) => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      });
    }
    onTubeClick?.(tube);
  };

  return (
    <group {...groupProps}>
      {/* Box body */}
      <RoundedBox args={[width, BOX_H, depth]} radius={0.18} smoothness={4} position={[0, BOX_H / 2, 0]}>
        <meshStandardMaterial color={lidColor || colors.body} roughness={0.65} metalness={0.02} />
      </RoundedBox>
      {/* Grid plate, a slightly darker inset */}
      <mesh position={[0, BOX_H + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width - 0.35, depth - 0.35]} />
        <meshStandardMaterial color={colors.bodyEdge} roughness={0.85} />
      </mesh>

      <SlotHoles rows={rows} cols={cols} occupied={occupied} color={colors.isDark ? '#1e293b' : colors.n300} />

      {highlightEmptySlots && onEmptySlotClick && (
        <EmptySlotTargets
          rows={rows}
          cols={cols}
          occupied={occupied}
          brandColor={colors.brand}
          onEmptySlotClick={onEmptySlotClick}
        />
      )}

      {placed.map((t) => {
        const key = t._id || `${t.row}:${t.col}`;
        return (
          <BoxTube
            key={key}
            tube={t}
            rows={rows}
            cols={cols}
            color={colors.typeColor(t.type)}
            glassColor={colors.glass}
            interactive={interactive}
            openOnClick={openOnClick}
            isOpen={openIds.has(key)}
            hovered={hoveredId === key}
            selected={selectedId && selectedId === t._id}
            onHover={(tube) => setHoveredId(tube ? (tube._id || `${tube.row}:${tube.col}`) : null)}
            onClick={handleTubeClick}
            reduced={reduced}
          />
        );
      })}

      {showLabels && (
        <>
          {Array.from({ length: cols }, (_, c) => (
            <Html key={`c${c}`} position={[slotPosition(0, c, rows, cols)[0], BOX_H + 0.02, -depth / 2 - 0.25]} center distanceFactor={labelScale} style={{ pointerEvents: 'none' }}>
              <span className="text-[10px] font-mono text-slate-400 select-none">{c + 1}</span>
            </Html>
          ))}
          {Array.from({ length: rows }, (_, r) => (
            <Html key={`r${r}`} position={[-width / 2 - 0.3, BOX_H + 0.02, slotPosition(r, 0, rows, cols)[2]]} center distanceFactor={labelScale} style={{ pointerEvents: 'none' }}>
              <span className="text-[10px] font-mono text-slate-400 select-none">{ROW_LETTERS[r]}</span>
            </Html>
          ))}
        </>
      )}
    </group>
  );
}
