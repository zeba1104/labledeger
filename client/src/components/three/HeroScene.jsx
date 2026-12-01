/**
 * Landing page hero: a cryo box with a few tubes that turns slowly and tilts
 * gently towards the pointer. Decorative only.
 *
 * Performance: renders continuously only while it's on screen and motion is
 * allowed; otherwise it renders a single still frame.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import { Canvas3D, StudioLights, useSceneColors, useReducedMotion } from './core';
import CryoBoxModel from './CryoBoxModel';

// A pleasant, believable fill pattern for a 5 × 7 demo box
const DEMO_TUBES = [
  [0, 0, 'Blood'], [0, 1, 'Blood'], [0, 2, 'Plasma'], [0, 4, 'DNA'], [0, 5, 'DNA'], [0, 6, 'RNA'],
  [1, 0, 'Blood'], [1, 1, 'Plasma'], [1, 3, 'Serum'], [1, 4, 'DNA'], [1, 6, 'RNA'],
  [2, 0, 'Cell Culture'], [2, 2, 'Serum'], [2, 3, 'Serum'], [2, 5, 'Proteins'],
  [3, 1, 'Cell Culture'], [3, 2, 'Saliva'], [3, 4, 'Enzyme'], [3, 5, 'Proteins'], [3, 6, 'Tissue'],
  [4, 0, 'Blood'], [4, 3, 'Saliva'], [4, 6, 'Tissue'],
].map(([row, col, type], i) => ({ _id: `demo-${i}`, row, col, type }));

function TurningBox({ colors, animate }) {
  const group = useRef();
  useFrame((state, dt) => {
    if (!group.current || !animate) return;
    const g = group.current;
    g.rotation.y += dt * 0.18;
    // ease towards a slight tilt that follows the pointer
    const tx = -state.pointer.y * 0.12;
    const tz = state.pointer.x * 0.06;
    g.rotation.x += (tx - g.rotation.x) * Math.min(1, dt * 3);
    g.rotation.z += (tz - g.rotation.z) * Math.min(1, dt * 3);
    g.position.y = Math.sin(state.clock.elapsedTime * 0.8) * 0.08;
  });
  return (
    <group ref={group} rotation={[0, -0.55, 0]}>
      <CryoBoxModel rows={5} cols={7} tubes={DEMO_TUBES} colors={colors} position={[0, -0.6, 0]} scale={0.92} />
    </group>
  );
}

/* Pull the camera back on narrow canvases so the turning box never gets cut off */
function FitCamera() {
  const { camera, size, invalidate } = useThree();
  useEffect(() => {
    const aspect = size.width / Math.max(size.height, 1);
    const k = aspect < 1.35 ? 1.35 / aspect : 1;
    camera.position.set(0, 8.2 * k, 12.6 * k);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, invalidate]);
  return null;
}

export default function HeroScene({ className = '' }) {
  const colors = useSceneColors();
  const reduced = useReducedMotion();
  const wrapRef = useRef(null);
  const [onScreen, setOnScreen] = useState(true);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const animate = !reduced && onScreen;
  const fallback = useMemo(() => null, []);

  return (
    <div ref={wrapRef} className={className}>
      <Canvas3D
        className="w-full h-full"
        ariaLabel="3D illustration of a cryogenic sample box with colour-coded tubes"
        frameloop={animate ? 'always' : 'demand'}
        // Far enough back that the box's diagonal stays inside the frame while it turns
        camera={{ position: [0, 8.2, 12.6], fov: 30 }}
        fallback={fallback}
      >
        <StudioLights isDark={colors.isDark} />
        <FitCamera />
        <TurningBox colors={colors} animate={animate} />
        <ContactShadows position={[0, -0.62, 0]} opacity={colors.isDark ? 0.55 : 0.35} scale={16} blur={2.6} far={4} resolution={512} color={colors.isDark ? '#000000' : '#0f172a'} />
      </Canvas3D>
    </div>
  );
}
