/**
 * Procedural cryotube: built from code, no 3D files to download.
 * Units: radius 0.5, body height 2.0, cap 0.5 (total about 2.5 tall).
 *
 *  fill:  0..1 liquid level (null = no liquid shown)
 *  color: sample-type colour for the cap and liquid
 *  label: optional text printed on a paper label band (sample ID)
 */
import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';

const BODY_TOP = 2.0;
const LIQUID_BOTTOM = 0.07;
const LIQUID_MAX = 1.9;

// Outer profile of a conical-bottom cryotube (x = radius, y = height)
const PROFILE = [
  [0.0, 0.0], [0.12, 0.02], [0.26, 0.08], [0.38, 0.18], [0.46, 0.32], [0.5, 0.5], [0.5, BODY_TOP],
].map(([x, y]) => new THREE.Vector2(x, y));

let sharedGeometries = null;
function geometries() {
  if (sharedGeometries) return sharedGeometries;
  const body = new THREE.LatheGeometry(PROFILE, 40);
  const cap = new THREE.CylinderGeometry(0.56, 0.56, 0.46, 40);
  const capTop = new THREE.CylinderGeometry(0.5, 0.56, 0.06, 40);
  const ring = new THREE.TorusGeometry(0.53, 0.025, 8, 40);
  const band = new THREE.CylinderGeometry(0.508, 0.508, 0.72, 40, 1, true);
  sharedGeometries = { body, cap, capTop, ring, band };
  return sharedGeometries;
}

// Liquid = the inner profile cut off at the fill height, closed with a flat top
const liquidCache = new Map();
function liquidGeometry(fill) {
  const key = Math.round(fill * 50) / 50;
  if (liquidCache.has(key)) return liquidCache.get(key);
  const h = LIQUID_BOTTOM + key * (LIQUID_MAX - LIQUID_BOTTOM);
  const inner = PROFILE.map((p) => new THREE.Vector2(Math.max(0, p.x * 0.9), Math.max(LIQUID_BOTTOM, p.y)));
  const pts = [new THREE.Vector2(0, LIQUID_BOTTOM)];
  for (let i = 1; i < inner.length; i++) {
    const a = inner[i - 1];
    const b = inner[i];
    if (b.y <= h) { pts.push(b); continue; }
    const t = (h - a.y) / (b.y - a.y || 1);
    pts.push(new THREE.Vector2(a.x + (b.x - a.x) * t, h));
    break;
  }
  if (pts[pts.length - 1].y < h) pts.push(new THREE.Vector2(pts[pts.length - 1].x, h));
  pts.push(new THREE.Vector2(0, h));
  const geo = new THREE.LatheGeometry(pts, 40);
  liquidCache.set(key, geo);
  return geo;
}

function useLabelTexture(text) {
  const texture = useMemo(() => {
    if (!text) return null;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0f172a';
    ctx.font = '600 54px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(text), canvas.width / 4, canvas.height / 2);
    ctx.fillText(String(text), (canvas.width * 3) / 4, canvas.height / 2);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, canvas.width, 6);
    ctx.fillRect(0, canvas.height - 6, canvas.width, 6);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, [text]);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

export default function TubeModel({ fill = 0.65, color = '#dc2626', glassColor = '#94a3b8', label, highlight = false, ...groupProps }) {
  const g = geometries();
  const labelTex = useLabelTexture(label);
  const liquid = typeof fill === 'number' && fill > 0.01 ? liquidGeometry(Math.min(1, fill)) : null;

  return (
    <group {...groupProps}>
      {liquid && (
        <mesh geometry={liquid} renderOrder={1}>
          <meshStandardMaterial color={color} roughness={0.35} metalness={0} transparent opacity={0.92} />
        </mesh>
      )}

      {/* Glass / polypropylene body */}
      <mesh geometry={g.body} renderOrder={2}>
        <meshStandardMaterial
          color={glassColor}
          roughness={0.12}
          metalness={0}
          transparent
          opacity={0.32}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {labelTex && (
        <mesh geometry={g.band} position={[0, 1.15, 0]} renderOrder={3}>
          <meshStandardMaterial map={labelTex} roughness={0.8} side={THREE.FrontSide} />
        </mesh>
      )}

      {/* Screw cap */}
      <mesh geometry={g.cap} position={[0, BODY_TOP + 0.23, 0]}>
        <meshStandardMaterial color={color} roughness={0.5} metalness={0.05} emissive={highlight ? color : '#000000'} emissiveIntensity={highlight ? 0.25 : 0} />
      </mesh>
      <mesh geometry={g.capTop} position={[0, BODY_TOP + 0.49, 0]}>
        <meshStandardMaterial color={color} roughness={0.45} />
      </mesh>
      <mesh geometry={g.ring} position={[0, BODY_TOP + 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <meshStandardMaterial color={color} roughness={0.5} />
      </mesh>
    </group>
  );
}
