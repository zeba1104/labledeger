/**
 * Procedural borosilicate glass test tube: built from code, no external GLB files.
 * Slender laboratory proportions (radius 0.36, body height 2.65, threaded neck,
 * silicone O-ring seal, and interactive cap).
 *
 * Supports:
 *  - GSAP helical unscrew/close animation (`open`)
 *  - GSAP exploded-view separation of cap, seal, label, and glass body (`exploded`)
 *  - Independent 3D cap dragging (`draggableCap`, `onCapDragChange`, `onCapClick`)
 *  - Gravity-aligned liquid clipping & slosh when tilted (`gravityLiquid`, `fill`)
 */
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';

const RADIUS = 0.36;
const BODY_TOP = 2.65;
const LIQUID_BOTTOM = 0.07;
const LIQUID_MAX = 2.45;

// Smooth hemispherical rounded bottom -> slender straight glass wall -> subtle flared lip
const PROFILE = (() => {
  const pts = [];
  const hemiSteps = 12;
  for (let i = 0; i <= hemiSteps; i++) {
    const theta = (i / hemiSteps) * (Math.PI / 2);
    const x = Math.sin(theta) * RADIUS;
    const y = RADIUS - Math.cos(theta) * RADIUS;
    pts.push(new THREE.Vector2(x, y));
  }
  pts.push(new THREE.Vector2(RADIUS, BODY_TOP - 0.06));
  pts.push(new THREE.Vector2(RADIUS + 0.048, BODY_TOP));
  return pts;
})();

let sharedGeometries = null;
function geometries() {
  if (sharedGeometries) return sharedGeometries;
  const body = new THREE.LatheGeometry(PROFILE, 44);
  const rim = new THREE.TorusGeometry(RADIUS + 0.032, 0.034, 14, 44);
  const thread = new THREE.TorusGeometry(RADIUS + 0.012, 0.014, 8, 36);
  const seal = new THREE.TorusGeometry(RADIUS * 0.88, 0.032, 12, 36);
  const specular = new THREE.CylinderGeometry(RADIUS + 0.002, RADIUS + 0.002, 1.95, 16, 1, true, 0.35, 0.14);
  const stopper = new THREE.CylinderGeometry(RADIUS * 0.96, RADIUS * 0.8, 0.36, 32);
  const stopperTop = new THREE.CylinderGeometry(RADIUS * 1.02, RADIUS * 0.96, 0.08, 32);
  const gradBand = new THREE.CylinderGeometry(RADIUS + 0.004, RADIUS + 0.004, 1.55, 36, 1, true);
  const labelBand = new THREE.CylinderGeometry(RADIUS + 0.008, RADIUS + 0.008, 0.68, 36, 1, true);
  const mistSphere = new THREE.SphereGeometry(0.11, 12, 12);
  const fullInner = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, LIQUID_BOTTOM),
      ...PROFILE.slice(1, -1).map((p) => new THREE.Vector2(Math.max(0, p.x * 0.87), Math.max(LIQUID_BOTTOM, p.y))),
      new THREE.Vector2(0, LIQUID_MAX),
    ],
    40
  );
  sharedGeometries = { body, rim, thread, seal, specular, stopper, stopperTop, gradBand, labelBand, mistSphere, fullInner };
  return sharedGeometries;
}

// Static liquid geometry for standard non-gravity canvases
const liquidCache = new Map();
function liquidGeometry(fill) {
  const key = Math.round(fill * 50) / 50;
  if (liquidCache.has(key)) return liquidCache.get(key);
  const h = LIQUID_BOTTOM + key * (LIQUID_MAX - LIQUID_BOTTOM);
  const inner = PROFILE.slice(0, -1).map((p) => new THREE.Vector2(Math.max(0, p.x * 0.87), Math.max(LIQUID_BOTTOM, p.y)));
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

let sharedGradTex = null;
function getGradTexture() {
  if (sharedGradTex) return sharedGradTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.font = '600 16px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  for (let i = 0; i <= 8; i++) {
    const y = 24 + i * 26;
    const isMajor = i % 2 === 0;
    ctx.lineWidth = isMajor ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(110, y);
    ctx.lineTo(isMajor ? 148 : 132, y);
    ctx.stroke();
    if (isMajor) {
      const ml = (10 - i).toString();
      ctx.fillText(`${ml}ml`, 154, y);
    }
  }
  sharedGradTex = new THREE.CanvasTexture(canvas);
  sharedGradTex.colorSpace = THREE.SRGBColorSpace;
  return sharedGradTex;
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
    ctx.font = '600 50px "JetBrains Mono", ui-monospace, monospace';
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

/* Rising cryogenic vapor puffs when the tube is uncapped */
function CryoMist({ active, geo, reduced }) {
  const puffs = useRef([]);
  const { invalidate } = useThree();

  useFrame((state) => {
    if (!active || reduced) return;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < 4; i++) {
      const mesh = puffs.current[i];
      if (!mesh) continue;
      const phase = ((t * 0.65 + i * 0.25) % 1);
      mesh.position.y = BODY_TOP + 0.08 + phase * 1.15;
      mesh.position.x = Math.sin(t * 2.2 + i * 1.7) * 0.11 * phase;
      mesh.position.z = Math.cos(t * 1.9 + i * 1.3) * 0.11 * phase;
      const s = 0.55 + phase * 1.35;
      mesh.scale.setScalar(s);
      if (mesh.material) {
        mesh.material.opacity = Math.sin(phase * Math.PI) * 0.38;
      }
    }
    invalidate();
  });

  if (!active) return null;
  return (
    <group>
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          ref={(el) => { puffs.current[i] = el; }}
          geometry={geo}
          position={[0, BODY_TOP + 0.15 + i * 0.22, 0]}
          renderOrder={5}
        >
          <meshBasicMaterial color="#e2e8f0" transparent opacity={reduced ? 0.25 : 0.3} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

export default function TubeModel({
  fill = 0.65,
  color = '#dc2626',
  glassColor = '#cbd5e1',
  label,
  highlight = false,
  open = false,
  exploded = false,
  draggableCap = false,
  gravityLiquid = false,
  hideCap = false,
  tiltVelocity = 0,
  capResetKey = 0,
  reduced = false,
  onClick,
  onCapClick,
  onCapDragChange,
  ...groupProps
}) {
  const g = geometries();
  const gradTex = getGradTexture();
  const labelTex = useLabelTexture(label);

  const rootRef = useRef();
  const bodyGroupRef = useRef();
  const stopperRef = useRef();
  const sealRef = useRef();
  const labelRef = useRef();
  const liquidRef = useRef();
  const meniscusRef = useRef();

  const { camera, gl, invalidate } = useThree();

  // Gravity-aligned world clipping plane for realistic liquid tilt
  const clipPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 10), []);
  const worldPos = useMemo(() => new THREE.Vector3(), []);
  const worldQuat = useMemo(() => new THREE.Quaternion(), []);
  const invQuat = useMemo(() => new THREE.Quaternion(), []);
  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const sloshPhase = useRef(0);

  // Independent cap drag state
  const dragState = useRef({
    active: false,
    moved: false,
    startClientX: 0,
    startClientY: 0,
    plane: new THREE.Plane(),
    offset: new THREE.Vector3(),
    intersect: new THREE.Vector3(),
    raycaster: new THREE.Raycaster(),
    ndc: new THREE.Vector2(),
  });

  const clampedFill = typeof fill === 'number' && fill > 0.01 ? Math.min(1, fill) : null;
  const staticLiquid = !gravityLiquid && clampedFill ? liquidGeometry(clampedFill) : null;
  const liquidTopY = clampedFill ? LIQUID_BOTTOM + clampedFill * (LIQUID_MAX - LIQUID_BOTTOM) : LIQUID_BOTTOM;

  // Reset cap position when requested
  useEffect(() => {
    const s = stopperRef.current;
    if (!s) return;
    gsap.killTweensOf(s.position);
    gsap.killTweensOf(s.rotation);
    s.position.set(0, BODY_TOP + 0.06, 0);
    s.rotation.set(0, 0, 0);
    invalidate();
  }, [capResetKey, invalidate]);

  // GSAP sequence for cap unscrew / close and exploded view
  useEffect(() => {
    const s = stopperRef.current;
    const seal = sealRef.current;
    const lbl = labelRef.current;
    const body = bodyGroupRef.current;
    const liq = liquidRef.current;
    if (!s) return;

    gsap.killTweensOf(s.position);
    gsap.killTweensOf(s.rotation);
    if (seal) gsap.killTweensOf(seal.position);
    if (lbl) {
      gsap.killTweensOf(lbl.position);
      gsap.killTweensOf(lbl.rotation);
    }
    if (body) {
      gsap.killTweensOf(body.position);
      gsap.killTweensOf(body.rotation);
    }
    if (liq) {
      gsap.killTweensOf(liq.position);
      gsap.killTweensOf(liq.scale);
    }

    const dur = reduced ? 0.01 : 1;

    if (exploded) {
      // Actual 4-part hardware 3D CAD exploded view (liquid sample hidden)
      if (body) {
        gsap.to(body.position, { x: -0.45, y: -0.15, z: 0, duration: 0.6 * dur, ease: 'power3.out', onUpdate: invalidate });
        gsap.to(body.rotation, { z: 0.06, duration: 0.6 * dur, ease: 'power2.out', onUpdate: invalidate });
      }
      if (liq) {
        gsap.to(liq.scale, {
          x: 0.001,
          y: 0.001,
          z: 0.001,
          duration: 0.3 * dur,
          ease: 'power2.in',
          onUpdate: invalidate,
          onComplete: () => {
            if (liquidRef.current) liquidRef.current.visible = false;
            invalidate();
          },
        });
      }
      if (lbl) {
        gsap.to(lbl.position, { x: 0.68, y: 1.45, z: 0.18, duration: 0.55 * dur, ease: 'power3.out', onUpdate: invalidate });
        gsap.to(lbl.rotation, { y: -0.25, duration: 0.55 * dur, ease: 'power2.out', onUpdate: invalidate });
      }
      if (seal) {
        gsap.to(seal.position, { x: -0.12, y: BODY_TOP + 0.18, z: 0, duration: 0.55 * dur, ease: 'power3.out', onUpdate: invalidate });
      }
      gsap.to(s.position, { x: 0.4, y: BODY_TOP + 0.52, z: 0.1, duration: 0.65 * dur, ease: 'power3.out', onUpdate: invalidate });
      gsap.to(s.rotation, { x: 0.15, y: Math.PI * 2, z: -0.28, duration: 0.65 * dur, ease: 'power2.out', onUpdate: invalidate });
    } else {
      if (body) {
        gsap.to(body.position, { x: 0, y: 0, z: 0, duration: 0.5 * dur, ease: 'power2.inOut', onUpdate: invalidate });
        gsap.to(body.rotation, { z: 0, duration: 0.5 * dur, ease: 'power2.inOut', onUpdate: invalidate });
      }
      if (liq) {
        liq.visible = true;
        gsap.to(liq.position, { x: 0, y: 0, z: 0, duration: 0.5 * dur, ease: 'power2.inOut', onUpdate: invalidate });
        gsap.to(liq.scale, { x: 1, y: 1, z: 1, duration: 0.45 * dur, ease: 'power2.out', onUpdate: invalidate });
      }
      if (seal) {
        gsap.to(seal.position, { x: 0, y: BODY_TOP - 0.04, z: 0, duration: 0.45 * dur, ease: 'power2.inOut', onUpdate: invalidate });
      }
      if (lbl) {
        gsap.to(lbl.position, { x: 0, y: 1.85, z: 0, duration: 0.45 * dur, ease: 'power2.inOut', onUpdate: invalidate });
        gsap.to(lbl.rotation, { y: 0, duration: 0.45 * dur, ease: 'power2.inOut', onUpdate: invalidate });
      }

      if (open) {
        const tl = gsap.timeline({ onUpdate: invalidate });
        tl.to(s.rotation, { y: s.rotation.y + Math.PI * 4, duration: 0.45 * dur, ease: 'power1.inOut' }, 0)
          .to(s.position, { y: BODY_TOP + 0.38, duration: 0.45 * dur, ease: 'power1.inOut' }, 0)
          .to(s.position, { x: 0.36, y: BODY_TOP + 0.96, z: 0.06, duration: 0.35 * dur, ease: 'power2.out' })
          .to(s.rotation, { z: -0.45, x: 0.2, duration: 0.35 * dur, ease: 'power2.out' }, '<');
      } else {
        const tl = gsap.timeline({ onUpdate: invalidate });
        tl.to(s.position, { x: 0, y: BODY_TOP + 0.34, z: 0, duration: 0.3 * dur, ease: 'power2.inOut' })
          .to(s.rotation, { x: 0, z: 0, duration: 0.3 * dur, ease: 'power2.inOut' }, '<')
          .to(s.position, { y: BODY_TOP + 0.06, duration: 0.4 * dur, ease: 'power2.out' })
          .to(s.rotation, { y: s.rotation.y - Math.PI * 4, duration: 0.4 * dur, ease: 'power2.out' }, '<');
      }
    }
  }, [open, exploded, reduced, invalidate]);

  // Independent cap dragging on camera-facing plane
  useEffect(() => {
    if (!draggableCap) return undefined;
    const dom = gl.domElement;

    const onPointerMove = (e) => {
      const ds = dragState.current;
      if (!ds.active || !stopperRef.current || !rootRef.current) return;

      const dist = Math.hypot(e.clientX - ds.startClientX, e.clientY - ds.startClientY);
      if (dist > 4) ds.moved = true;

      const rect = dom.getBoundingClientRect();
      ds.ndc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      ds.raycaster.setFromCamera(ds.ndc, camera);
      if (ds.raycaster.ray.intersectPlane(ds.plane, ds.intersect)) {
        const worldTarget = ds.intersect.clone().add(ds.offset);
        rootRef.current.worldToLocal(worldTarget);
        // Keep cap above bottom of tube
        worldTarget.y = Math.max(BODY_TOP + 0.05, Math.min(BODY_TOP + 2.8, worldTarget.y));
        worldTarget.x = Math.max(-2.2, Math.min(2.2, worldTarget.x));
        worldTarget.z = Math.max(-2.2, Math.min(2.2, worldTarget.z));
        stopperRef.current.position.copy(worldTarget);
        invalidate();
      }
    };

    const onPointerUp = () => {
      const ds = dragState.current;
      if (!ds.active) return;
      const wasMoved = ds.moved;
      ds.active = false;
      onCapDragChange?.(false);
      if (!wasMoved) {
        onCapClick?.();
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [draggableCap, camera, gl, invalidate, onCapClick, onCapDragChange]);

  const handleCapPointerDown = (e) => {
    if (!draggableCap && !onCapClick) return;
    e.stopPropagation();

    if (!draggableCap) {
      onCapClick?.();
      return;
    }

    const ds = dragState.current;
    ds.active = true;
    ds.moved = false;
    ds.startClientX = e.clientX;
    ds.startClientY = e.clientY;

    const capWorld = new THREE.Vector3();
    stopperRef.current.getWorldPosition(capWorld);
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    ds.plane.setFromNormalAndCoplanarPoint(camDir.negate(), capWorld);

    const rect = gl.domElement.getBoundingClientRect();
    ds.ndc.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    ds.raycaster.setFromCamera(ds.ndc, camera);
    if (ds.raycaster.ray.intersectPlane(ds.plane, ds.intersect)) {
      ds.offset.copy(capWorld).sub(ds.intersect);
    } else {
      ds.offset.set(0, 0, 0);
    }
    onCapDragChange?.(true);
  };

  // Update world-space horizontal clipping plane & meniscus when gravityLiquid is active
  useFrame((state, dt) => {
    if (!gravityLiquid || !rootRef.current || !clampedFill) return;

    rootRef.current.getWorldPosition(worldPos);
    rootRef.current.getWorldQuaternion(worldQuat);

    // Compute world position of liquid surface along tube's local Y axis
    const localSurface = new THREE.Vector3(0, liquidTopY, 0).applyQuaternion(worldQuat).add(worldPos);

    // Subtle slosh wave normal driven by tiltVelocity + idle oscillation
    sloshPhase.current += dt * 5.2;
    const sloshAmp = Math.min(0.22, Math.abs(tiltVelocity) * 0.35 + (open ? 0.03 : 0.01));
    const nx = Math.sin(sloshPhase.current) * sloshAmp;
    const nz = Math.cos(sloshPhase.current * 0.85) * sloshAmp * 0.7;

    // Clipping plane normal points DOWN (-Y) so everything BELOW localSurface.y is kept
    const planeNormal = new THREE.Vector3(nx, -1, nz).normalize();
    clipPlane.setFromNormalAndCoplanarPoint(planeNormal, localSurface);

    if (meniscusRef.current) {
      // Align meniscus disc with the tilted gravity plane in local space
      invQuat.copy(worldQuat).invert();
      const worldUp = new THREE.Vector3(-nx, 1, -nz).normalize().applyQuaternion(invQuat);
      meniscusRef.current.position.set(0, liquidTopY, 0);
      meniscusRef.current.quaternion.setFromUnitVectors(upVec, worldUp);
    }

    if (Math.abs(tiltVelocity) > 0.01 || open) {
      invalidate();
    }
  });

  return (
    <group ref={rootRef} onClick={onClick} {...groupProps}>
      {/* Reagent liquid inside tube */}
      {clampedFill && (
        <group ref={liquidRef}>
          {gravityLiquid ? (
            <>
              <mesh geometry={g.fullInner} renderOrder={1}>
                <meshPhysicalMaterial
                  color={color}
                  roughness={0.18}
                  metalness={0}
                  clearcoat={0.75}
                  emissive={open || highlight ? color : '#000000'}
                  emissiveIntensity={open ? 0.22 : highlight ? 0.14 : 0}
                  transparent
                  opacity={0.9}
                  clippingPlanes={[clipPlane]}
                  clipShadows
                  side={THREE.DoubleSide}
                />
              </mesh>
              {/* Gravity-aligned solid meniscus surface */}
              <mesh ref={meniscusRef} position={[0, liquidTopY, 0]} renderOrder={1}>
                <cylinderGeometry args={[RADIUS * 0.85, RADIUS * 0.85, 0.025, 32]} />
                <meshPhysicalMaterial
                  color={color}
                  roughness={0.12}
                  clearcoat={1}
                  emissive={color}
                  emissiveIntensity={0.18}
                  transparent
                  opacity={0.92}
                />
              </mesh>
            </>
          ) : (
            <>
              <mesh geometry={staticLiquid} renderOrder={1}>
                <meshPhysicalMaterial
                  color={color}
                  roughness={0.2}
                  metalness={0}
                  clearcoat={0.7}
                  emissive={open || highlight ? color : '#000000'}
                  emissiveIntensity={open ? 0.22 : highlight ? 0.14 : 0}
                  transparent
                  opacity={0.9}
                />
              </mesh>
              <mesh position={[0, liquidTopY, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={1}>
                <ringGeometry args={[RADIUS * 0.72, RADIUS * 0.87, 32]} />
                <meshBasicMaterial color="#ffffff" transparent opacity={0.4} side={THREE.DoubleSide} />
              </mesh>
            </>
          )}
        </group>
      )}

      <group ref={bodyGroupRef}>
        {/* Borosilicate glass body */}
        <mesh geometry={g.body} renderOrder={2}>
        <meshPhysicalMaterial
          color={glassColor}
          roughness={0.05}
          metalness={0.02}
          ior={1.47}
          clearcoat={1}
          clearcoatRoughness={0.03}
          reflectivity={1}
          transparent
          opacity={0.27}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Glossy vertical glass specular highlight */}
      <mesh geometry={g.specular} position={[0, 1.48, 0]} renderOrder={2}>
        <meshBasicMaterial color="#ffffff" transparent opacity={0.22} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>

      {/* Threaded glass neck rings */}
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          geometry={g.thread}
          position={[0, BODY_TOP - 0.14 - i * 0.065, 0]}
          rotation={[Math.PI / 2 + 0.06, 0, 0]}
          renderOrder={2}
        >
          <meshPhysicalMaterial color={glassColor} roughness={0.12} clearcoat={1} transparent opacity={0.45} />
        </mesh>
      ))}

      {/* Flared glass rim */}
      <mesh geometry={g.rim} position={[0, BODY_TOP, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={2}>
        <meshPhysicalMaterial color={glassColor} roughness={0.06} clearcoat={1} transparent opacity={0.6} />
      </mesh>

      {/* Graduated mL tick marks on glass */}
      <mesh geometry={g.gradBand} position={[0, 1.35, 0]} renderOrder={3}>
        <meshBasicMaterial map={gradTex} transparent opacity={0.85} depthWrite={false} />
      </mesh>
      </group>

      {/* Silicone O-Ring Seal (separates cleanly in exploded view) */}
      <mesh ref={sealRef} geometry={g.seal} position={[0, BODY_TOP - 0.04, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={3}>
        <meshStandardMaterial color="#0f172a" roughness={0.65} metalness={0.05} />
      </mesh>

      {/* Optional printed specimen ID band */}
      {labelTex && (
        <mesh ref={labelRef} geometry={g.labelBand} position={[0, 1.85, 0]} renderOrder={4}>
          <meshStandardMaterial map={labelTex} roughness={0.8} side={THREE.FrontSide} />
        </mesh>
      )}

      {/* Rising cryo mist when uncapped */}
      <CryoMist active={open && !exploded} geo={g.mistSphere} reduced={reduced} />

      {/* Interactive Cap / Stopper (click to unscrew, drag to move independently) */}
      {!hideCap && (
        <group
          ref={stopperRef}
          position={[0, BODY_TOP + 0.06, 0]}
          onPointerDown={handleCapPointerDown}
        >
        <mesh geometry={g.stopper}>
          <meshStandardMaterial
            color={color}
            roughness={0.38}
            metalness={0.06}
            emissive={highlight || open ? color : '#000000'}
            emissiveIntensity={open ? 0.28 : highlight ? 0.2 : 0}
          />
        </mesh>
        <mesh geometry={g.stopperTop} position={[0, 0.2, 0]}>
          <meshStandardMaterial color={color} roughness={0.32} />
        </mesh>
        </group>
      )}
    </group>
  );
}
