/**
 * Small decorative tube for the QR scanner.
 *
 * - Idle / scanning: hovers above a slot and turns slowly, pausing each time
 *   its label faces the viewer.
 * - Found: turns its label to the front, drops into the slot with a small
 *   bounce, and the cap takes the sample-type colour.
 * - Reduced motion: a still tube, label to the front, already in its slot.
 *
 * Props: found (bool), sample (the scanned sample, for type, ID and fill), className
 */
import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Canvas3D, StudioLights, useSceneColors, useReducedMotion } from './core';
import TubeModel from './TubeModel';
import { getTubeFill } from '../../lib/tube';

const LABEL_FACING = -Math.PI / 2; // the label's text faces +z (the camera)
const PLATE_TOP = -1.15;
const SEAT_Y = -1.45; // tube base when seated; the bottom sits inside the plate
const HOVER = 0.45; // how high it floats above the slot while scanning
const HALF_TURN = 3.4; // seconds per half turn (the label faces front twice per turn)
const GRAVITY = 9.5;
const BOUNCE = 0.28;

function Tube({ found, reduced, color, glassColor, fill, label }) {
  const group = useRef();
  const st = useRef({ lift: HOVER, v: 0, angle: LABEL_FACING, t: 0 });

  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    const s = st.current;
    if (reduced) {
      g.position.y = SEAT_Y;
      g.rotation.y = LABEL_FACING;
      return;
    }
    const dt = Math.min(delta, 0.05);
    if (!found) {
      // Eased half turns: fast between, slow while the label faces the viewer
      s.t += dt;
      const u = s.t / HALF_TURN;
      const n = Math.floor(u);
      const f = u - n;
      s.angle = LABEL_FACING + Math.PI * (n + f - Math.sin(2 * Math.PI * f) / (2 * Math.PI));
      s.lift = HOVER + Math.sin(state.clock.elapsedTime * 1.6) * 0.03;
      s.v = 0;
    } else {
      // Label to the front, then fall into the slot and settle
      const goal = LABEL_FACING + Math.round((s.angle - LABEL_FACING) / Math.PI) * Math.PI;
      s.angle += (goal - s.angle) * (1 - Math.exp(-10 * dt));
      s.v -= GRAVITY * dt;
      s.lift += s.v * dt;
      if (s.lift <= 0) {
        s.lift = 0;
        s.v = Math.abs(s.v) > 0.6 ? -s.v * BOUNCE : 0;
      }
    }
    g.position.y = SEAT_Y + s.lift;
    g.rotation.y = s.angle;
  });

  return (
    <group ref={group} position={[0, reduced ? SEAT_Y : SEAT_Y + HOVER, 0]} rotation={[0, LABEL_FACING, 0]}>
      <TubeModel fill={fill} color={color} glassColor={glassColor} label={label} />
    </group>
  );
}

function LookAtCentre() {
  const { camera, invalidate } = useThree();
  useEffect(() => {
    camera.lookAt(0, 0.05, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, invalidate]);
  return null;
}

export default function ScannerTube3D({ found = false, sample = null, className = '' }) {
  const colors = useSceneColors();
  const reduced = useReducedMotion();
  const isFound = Boolean(found && sample);
  const fill = isFound ? (getTubeFill(sample).fill ?? 0.55) : 0.55;

  return (
    <Canvas3D
      className={className}
      role="presentation"
      frameloop={reduced ? 'demand' : 'always'}
      camera={{ position: [0, 1.55, 6.9], fov: 30 }}
      fallback={null}
    >
      <StudioLights isDark={colors.isDark} />
      <LookAtCentre />

      {/* A single slot for the tube to drop into */}
      <mesh position={[0, PLATE_TOP - 0.1, 0]}>
        <cylinderGeometry args={[0.95, 0.95, 0.2, 48]} />
        <meshStandardMaterial color={colors.body} roughness={0.65} metalness={0.02} />
      </mesh>
      <mesh position={[0, PLATE_TOP + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.58, 40]} />
        <meshStandardMaterial color={colors.isDark ? '#1e293b' : colors.n300} roughness={0.9} />
      </mesh>

      <Tube
        found={isFound}
        reduced={reduced}
        color={isFound ? colors.typeColor(sample.type) : colors.n400}
        glassColor={colors.glass}
        fill={fill}
        label={isFound ? sample.sampleId : 'LAB-····'}
      />
    </Canvas3D>
  );
}
