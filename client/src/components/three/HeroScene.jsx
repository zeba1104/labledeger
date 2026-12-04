/**
 * Playable Interactive 3D Laboratory Hero:
 *  1. Click any test tube in the 5×7 cryo rack to pick it up
 *  2. Drag (mouse or touch) to rotate & tilt the bottle freely in 3D
 *  3. Click the cap to unscrew/open or close with GSAP helical animation
 *  4. Drag the cap independently in 3D space
 *  5. Fill control animates colored liquid rising inside the glass tube
 *  6. Gravity-aligned liquid tilts & sloshes when the bottle tilts
 *  7. Exploded view separates cap, silicone O-ring seal, ID label & glass body
 *  8. Click any empty rack slot to place the bottle back into the rack
 *  9. Reset restores all original positions & states
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import gsap from 'gsap';
import { RotateCcw, Layers, Droplets, Compass, ArrowUpFromLine } from 'lucide-react';
import { Canvas3D, StudioLights, useSceneColors, useReducedMotion } from './core';
import CryoBoxModel, { slotPosition } from './CryoBoxModel';
import TubeModel from './TubeModel';

const INITIAL_TUBES = [
  [0, 0, 'Blood', 'LAB-0001'], [0, 1, 'Blood', 'LAB-0002'], [0, 2, 'Plasma', 'LAB-0003'], [0, 4, 'DNA', 'LAB-0004'], [0, 5, 'DNA', 'LAB-0005'], [0, 6, 'RNA', 'LAB-0006'],
  [1, 0, 'Blood', 'LAB-0007'], [1, 1, 'Plasma', 'LAB-0008'], [1, 3, 'Serum', 'LAB-0009'], [1, 4, 'DNA', 'LAB-0010'], [1, 6, 'RNA', 'LAB-0011'],
  [2, 0, 'Cell Culture', 'LAB-0012'], [2, 2, 'Serum', 'LAB-0013'], [2, 3, 'Serum', 'LAB-0014'], [2, 5, 'Proteins', 'LAB-0015'],
  [3, 1, 'Cell Culture', 'LAB-0016'], [3, 2, 'Saliva', 'LAB-0017'], [3, 4, 'Enzyme', 'LAB-0018'], [3, 5, 'Proteins', 'LAB-0019'], [3, 6, 'Tissue', 'LAB-0020'],
  [4, 0, 'Blood', 'LAB-0021'], [4, 3, 'Saliva', 'LAB-0022'], [4, 6, 'Tissue', 'LAB-0023'],
].map(([row, col, type, sampleId], i) => ({
  _id: `demo-${i}`,
  row,
  col,
  type,
  sampleId,
  fill: 0.62,
}));

function FitCamera({ picked }) {
  const { camera, size, invalidate } = useThree();
  useEffect(() => {
    const aspect = size.width / Math.max(size.height, 1);
    const k = aspect < 1.3 ? 1.3 / aspect : 1;
    const targetPos = picked
      ? { x: 0, y: 4.8 * k, z: 10.2 * k }
      : { x: 0, y: 8.0 * k, z: 12.2 * k };
    gsap.to(camera.position, {
      ...targetPos,
      duration: 0.65,
      ease: 'power2.out',
      onUpdate: () => {
        camera.lookAt(0, picked ? 0.55 : -0.1, 0);
        camera.updateProjectionMatrix();
        invalidate();
      },
    });
  }, [camera, size.width, size.height, picked, invalidate]);
  return null;
}

function PlayableStage({
  tubes,
  pickedTube,
  isOpen,
  isExploded,
  fillLevel,
  capResetKey,
  tiltDemoTrigger,
  colors,
  animate,
  reduced,
  onPickTube,
  onPlaceInSlot,
  onToggleCap,
  onCapDragChange,
  isDraggingCap,
}) {
  const rackRef = useRef();
  const heldRef = useRef();
  const { gl, invalidate } = useThree();

  const [tiltVelocity, setTiltVelocity] = useState(0);
  const bottleDrag = useRef({ active: false, lastX: 0, lastY: 0, vx: 0, vy: 0 });

  // Animate rack position when a tube is picked up vs resting
  useEffect(() => {
    if (!rackRef.current) return;
    const dur = reduced ? 0.01 : 0.65;
    if (pickedTube) {
      gsap.to(rackRef.current.position, { x: 0, y: -1.45, z: -1.35, duration: dur, ease: 'power3.out', onUpdate: invalidate });
      gsap.to(rackRef.current.rotation, { x: 0.14, y: -0.32, z: 0, duration: dur, ease: 'power3.out', onUpdate: invalidate });
    } else {
      gsap.to(rackRef.current.position, { x: 0, y: -0.55, z: 0, duration: dur, ease: 'power3.out', onUpdate: invalidate });
      gsap.to(rackRef.current.rotation, { x: 0, y: -0.55, z: 0, duration: dur, ease: 'power3.out', onUpdate: invalidate });
    }
  }, [pickedTube, reduced, invalidate]);

  // Animate held tube lifting from its rack slot to the foreground inspection stage
  useEffect(() => {
    if (!pickedTube || !heldRef.current) return;
    const [sx, sy, sz] = slotPosition(pickedTube.row, pickedTube.col, 5, 7);
    const g = heldRef.current;
    gsap.killTweensOf(g.position);
    gsap.killTweensOf(g.rotation);
    gsap.killTweensOf(g.scale);

    g.position.set(sx * 0.85, sy - 0.8, sz * 0.85 - 1.0);
    g.rotation.set(0, -0.3, 0);
    g.scale.setScalar(0.66);

    const dur = reduced ? 0.01 : 0.65;
    gsap.to(g.position, { x: 0, y: 0.25, z: 2.35, duration: dur, ease: 'back.out(1.2)', onUpdate: invalidate });
    gsap.to(g.rotation, { x: 0.12, y: 0.2, z: 0, duration: dur, ease: 'power3.out', onUpdate: invalidate });
    gsap.to(g.scale, { x: 1.32, y: 1.32, z: 1.32, duration: dur, ease: 'power3.out', onUpdate: invalidate });
  }, [pickedTube?._id, reduced, invalidate]);

  // Reframe lifted tube when Explode is toggled so all separated parts fit inside the viewport
  useEffect(() => {
    const g = heldRef.current;
    if (!g || !pickedTube) return;
    const dur = reduced ? 0.01 : 0.55;
    gsap.to(g.position, {
      y: isExploded ? -0.45 : 0.25,
      z: isExploded ? 2.15 : 2.35,
      duration: dur,
      ease: 'power2.out',
      onUpdate: invalidate,
    });
    gsap.to(g.scale, {
      x: isExploded ? 1.02 : 1.32,
      y: isExploded ? 1.02 : 1.32,
      z: isExploded ? 1.02 : 1.32,
      duration: dur,
      ease: 'power2.out',
      onUpdate: invalidate,
    });
  }, [isExploded, pickedTube, reduced, invalidate]);

  // Tilt demo sequence triggered by the Tilt button
  useEffect(() => {
    if (!tiltDemoTrigger || !heldRef.current) return;
    const g = heldRef.current;
    const dur = reduced ? 0.01 : 1;
    const tl = gsap.timeline({
      onUpdate: () => {
        setTiltVelocity(0.45);
        invalidate();
      },
      onComplete: () => setTiltVelocity(0),
    });
    tl.to(g.rotation, { z: 0.68, x: 0.18, duration: 0.45 * dur, ease: 'power2.out' })
      .to(g.rotation, { z: -0.62, x: -0.1, duration: 0.65 * dur, ease: 'power2.inOut' })
      .to(g.rotation, { z: 0, x: 0.12, duration: 0.45 * dur, ease: 'power2.out' });
  }, [tiltDemoTrigger, reduced, invalidate]);

  // Free 3D pointer-drag rotation & tilt for the picked-up bottle
  useEffect(() => {
    if (!pickedTube) return undefined;
    const dom = gl.domElement;

    const onMove = (e) => {
      const bd = bottleDrag.current;
      if (!bd.active || !heldRef.current || isDraggingCap) return;
      const dx = e.clientX - bd.lastX;
      const dy = e.clientY - bd.lastY;
      bd.lastX = e.clientX;
      bd.lastY = e.clientY;
      bd.vx = dx * 0.011;
      bd.vy = dy * 0.011;
      heldRef.current.rotation.y += bd.vx;
      heldRef.current.rotation.x = Math.max(-1.35, Math.min(1.35, heldRef.current.rotation.x + bd.vy));
      heldRef.current.rotation.z = Math.max(-1.1, Math.min(1.1, heldRef.current.rotation.z - bd.vx * 0.35));
      setTiltVelocity(Math.min(1, Math.hypot(bd.vx, bd.vy) * 6));
      invalidate();
    };

    const onUp = () => {
      bottleDrag.current.active = false;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [pickedTube, isDraggingCap, gl, invalidate]);

  // Gentle idle rack sway when resting + damped slosh decay when held
  useFrame((state, dt) => {
    if (rackRef.current && !pickedTube && animate) {
      rackRef.current.rotation.y += dt * 0.14;
      rackRef.current.position.y = -0.55 + Math.sin(state.clock.elapsedTime * 0.8) * 0.06;
    }
    if (pickedTube && !bottleDrag.current.active && Math.abs(tiltVelocity) > 0.005) {
      const next = tiltVelocity * Math.exp(-4.5 * dt);
      setTiltVelocity(next < 0.005 ? 0 : next);
      invalidate();
    }
  });

  const rackTubes = useMemo(
    () => (pickedTube ? tubes.filter((t) => t._id !== pickedTube._id) : tubes),
    [tubes, pickedTube]
  );

  return (
    <>
      <group ref={rackRef} position={[0, -0.55, 0]} rotation={[0, -0.55, 0]}>
        <CryoBoxModel
          rows={5}
          cols={7}
          tubes={rackTubes}
          colors={colors}
          highlightEmptySlots={Boolean(pickedTube)}
          onTubeClick={onPickTube}
          onEmptySlotClick={onPlaceInSlot}
          reduced={reduced}
          scale={0.92}
        />
      </group>

      {pickedTube && (
        <group
          ref={heldRef}
          onPointerDown={(e) => {
            if (isDraggingCap) return;
            e.stopPropagation();
            bottleDrag.current.active = true;
            bottleDrag.current.lastX = e.clientX;
            bottleDrag.current.lastY = e.clientY;
          }}
        >
          <TubeModel
            fill={fillLevel}
            color={colors.typeColor(pickedTube.type)}
            glassColor={colors.glass}
            label={pickedTube.sampleId}
            open={isOpen}
            exploded={isExploded}
            draggableCap
            gravityLiquid
            tiltVelocity={tiltVelocity}
            capResetKey={capResetKey}
            reduced={reduced}
            onCapClick={onToggleCap}
            onCapDragChange={onCapDragChange}
            highlight
          />
        </group>
      )}
    </>
  );
}

export default function HeroScene({ className = '' }) {
  const colors = useSceneColors();
  const reduced = useReducedMotion();
  const wrapRef = useRef(null);
  const [onScreen, setOnScreen] = useState(true);

  const [tubes, setTubes] = useState(INITIAL_TUBES);
  const [pickedId, setPickedId] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isExploded, setIsExploded] = useState(false);
  const [fillLevel, setFillLevel] = useState(0.62);
  const [capResetKey, setCapResetKey] = useState(0);
  const [tiltDemoTrigger, setTiltDemoTrigger] = useState(0);
  const [isDraggingCap, setIsDraggingCap] = useState(false);

  const fillTweenRef = useRef(null);
  const pickedTube = useMemo(() => tubes.find((t) => t._id === pickedId) || null, [tubes, pickedId]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const handlePickTube = useCallback((tube) => {
    setPickedId(tube._id);
    setIsOpen(false);
    setIsExploded(false);
    setFillLevel(tube.fill ?? 0.62);
    setCapResetKey((k) => k + 1);
  }, []);

  const handlePlaceInSlot = useCallback(({ row, col }) => {
    if (!pickedId) return;
    setTubes((prev) =>
      prev.map((t) => (t._id === pickedId ? { ...t, row, col, fill: fillLevel } : t))
    );
    setPickedId(null);
    setIsOpen(false);
    setIsExploded(false);
  }, [pickedId, fillLevel]);

  const handleFillCycle = () => {
    if (!pickedTube) return;
    const nextTarget = fillLevel < 0.45 ? 0.65 : fillLevel < 0.85 ? 0.94 : 0.24;
    if (fillTweenRef.current) fillTweenRef.current.kill();
    const proxy = { val: fillLevel };
    fillTweenRef.current = gsap.to(proxy, {
      val: nextTarget,
      duration: reduced ? 0.01 : 0.85,
      ease: 'power2.out',
      onUpdate: () => setFillLevel(proxy.val),
    });
  };

  const handleReset = () => {
    if (fillTweenRef.current) fillTweenRef.current.kill();
    setTubes(INITIAL_TUBES);
    setPickedId(null);
    setIsOpen(false);
    setIsExploded(false);
    setFillLevel(0.62);
    setCapResetKey((k) => k + 1);
  };

  const animate = !reduced && onScreen;

  return (
    <div ref={wrapRef} className={`${className} touch-none select-none`}>
      <Canvas3D
        className="w-full h-full"
        ariaLabel="Playable 3D laboratory rack and borosilicate test tubes"
        frameloop={animate ? 'always' : 'demand'}
        camera={{ position: [0, 8.0, 12.2], fov: 30 }}
        canvasProps={{ gl: { antialias: true, alpha: true, localClippingEnabled: true, powerPreference: 'high-performance' } }}
      >
        <StudioLights isDark={colors.isDark} />
        <pointLight position={[3, 4, 4]} intensity={colors.isDark ? 1.2 : 0.7} color={colors.brand} />

        {/* Procedural studio reflections for realistic borosilicate glass */}
        <Environment resolution={128}>
          <Lightformer form="rect" intensity={2.2} position={[0, 6, 3]} scale={[10, 4, 1]} rotation={[Math.PI / 3, 0, 0]} color="#ffffff" />
          <Lightformer form="rect" intensity={1.4} position={[-6, 3, 2]} scale={[5, 6, 1]} rotation={[0, Math.PI / 2, 0]} color="#ffe4e6" />
          <Lightformer form="rect" intensity={1.2} position={[6, 2, -2]} scale={[5, 6, 1]} rotation={[0, -Math.PI / 2, 0]} color="#e2e8f0" />
        </Environment>

        <FitCamera picked={Boolean(pickedTube)} />

        <PlayableStage
          tubes={tubes}
          pickedTube={pickedTube}
          isOpen={isOpen}
          isExploded={isExploded}
          fillLevel={fillLevel}
          capResetKey={capResetKey}
          tiltDemoTrigger={tiltDemoTrigger}
          colors={colors}
          animate={animate}
          reduced={reduced}
          onPickTube={handlePickTube}
          onPlaceInSlot={handlePlaceInSlot}
          onToggleCap={() => {
            if (isExploded) setIsExploded(false);
            setIsOpen((o) => !o);
          }}
          onCapDragChange={setIsDraggingCap}
          isDraggingCap={isDraggingCap}
        />

        {!pickedTube && (
          <OrbitControls
            enableZoom={false}
            enablePan={false}
            enableDamping
            dampingFactor={0.08}
            minPolarAngle={0.45}
            maxPolarAngle={Math.PI / 2.25}
          />
        )}

        <ContactShadows
          position={[0, -1.48, 0]}
          opacity={colors.isDark ? 0.55 : 0.32}
          scale={18}
          blur={2.6}
          far={5}
          resolution={512}
          color={colors.isDark ? '#000000' : '#0f172a'}
        />
      </Canvas3D>

      {/* Minimal Playable 3D Toy Controls */}
      <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {!pickedTube ? (
          <>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/90 dark:border-slate-700 shadow-sm text-[11px] font-medium text-slate-700 dark:text-slate-200">
              <span className="w-2 h-2 rounded-full bg-brand-600 animate-pulse" />
              <span>Click any tube to pick up · Drag to orbit</span>
            </span>
            <button
              type="button"
              onClick={handleReset}
              className="pointer-events-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/90 dark:border-slate-700 shadow-sm text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-brand-600 transition-colors"
              title="Reset rack"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </>
        ) : (
          <div className="w-full flex flex-wrap items-center justify-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={() => {
                if (isExploded) setIsExploded(false);
                setIsOpen((o) => !o);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border shadow-sm backdrop-blur-md transition-all active:scale-95 ${
                isOpen
                  ? 'bg-brand-600 text-white border-brand-600'
                  : 'bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-brand-300'
              }`}
            >
              <ArrowUpFromLine className="w-3 h-3" />
              <span>{isOpen ? 'Close Cap' : 'Unscrew Cap'}</span>
            </button>

            <button
              type="button"
              onClick={handleFillCycle}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-brand-300 shadow-sm backdrop-blur-md transition-all active:scale-95"
            >
              <Droplets className="w-3 h-3 text-brand-600" />
              <span>Fill ({Math.round(fillLevel * 100)}%)</span>
            </button>

            <button
              type="button"
              onClick={() => setTiltDemoTrigger((n) => n + 1)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-brand-300 shadow-sm backdrop-blur-md transition-all active:scale-95"
            >
              <Compass className="w-3 h-3 text-brand-600" />
              <span>Tilt</span>
            </button>

            <button
              type="button"
              onClick={() => setIsExploded((e) => !e)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border shadow-sm backdrop-blur-md transition-all active:scale-95 ${
                isExploded
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-brand-600 dark:border-brand-600'
                  : 'bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-brand-300'
              }`}
            >
              <Layers className="w-3 h-3" />
              <span>Explode</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold bg-white/95 dark:bg-slate-900/95 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:text-brand-600 shadow-sm backdrop-blur-md transition-all active:scale-95"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
