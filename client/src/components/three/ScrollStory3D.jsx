/**
 * Landing "How it works" scroll story: one tube travels through the five steps
 * (register → store → transfer → experiment → audit) as the section scrolls by.
 *
 * Props
 *  getProgress: () => number   scroll progress through the steps, 0..1 (read from the DOM)
 *  className:   wrapper size (e.g. "absolute inset-0")
 *
 * Mapping: progress p (0..1) becomes a story position s = p * 5 - 0.5, so the
 * tube is exactly in step i's state when the middle of step i's text block
 * crosses the reading line. s < 0 is the "appear" lead-in before step 1.
 *
 * Rendering is on demand: a scroll event only invalidates; each frame damps the
 * story position towards the target and keeps requesting frames until it
 * settles. With reduced motion the tube jumps to the nearest step's state.
 */
import React, { useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import { Canvas3D, StudioLights, useSceneColors, useReducedMotion } from './core';
import TubeModel from './TubeModel';
import CryoBoxModel, { BOX_H, slotPosition } from './CryoBoxModel';

const STEP_COUNT = 5;
const LAST = STEP_COUNT - 1;

// Two small 2 × 2 boxes, side by side
const BOX_ROWS = 2;
const BOX_COLS = 2;
const BOX_SCALE = 0.75;
const BOX_A_X = -1.8;
const BOX_B_X = 1.8;
const BOX_TOP = BOX_H * BOX_SCALE;

// The tube model is 2.5 units tall with its origin at the bottom tip
const TUBE_HALF = 1.25;
const SEATED_SCALE = 0.62 * BOX_SCALE; // same size as the box's own tubes
const SEATED_Y = (BOX_H - 0.55) * BOX_SCALE; // base of a tube sitting in a slot
const LABEL_FACING = -Math.PI / 2; // the label's text faces +z (the camera)

const TUBE_TYPE = 'DNA';
const TUBE_ID = 'LAB-2026-0001';

// Floating "register" pose, the raised "experiment" pose and the transfer lift
const REG = { x: 0, y: 1.0, z: 0.4, scale: 0.8 };
const EXP_Y = 1.3;
const EXP_TILT = 0.5;
const LIFT = 1.2;
const FILL_FULL = 0.65;
const FILL_USED = 0.42;

function slotXZ(boxX, row, col) {
  const [x, , z] = slotPosition(row, col, BOX_ROWS, BOX_COLS);
  return [boxX + x * BOX_SCALE, z * BOX_SCALE];
}
const [A_X, A_Z] = slotXZ(BOX_A_X, 1, 1); // store: box A, slot B2
const [B_X, B_Z] = slotXZ(BOX_B_X, 1, 0); // transfer: box B, slot B1

const tubes = (list) => list.map(([row, col, type], i) => ({ _id: `story-${type}-${i}`, row, col, type }));
const BOX_A_TUBES = tubes([[0, 0, 'Blood'], [0, 1, 'Serum'], [1, 0, 'Plasma']]);
const BOX_B_TUBES = tubes([[0, 0, 'RNA'], [0, 1, 'Cell Culture'], [1, 1, 'Proteins']]);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, t) => {
  const x = clamp((t - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};

/** Tube pose for a story position s (-0.5 .. 4). */
function poseAt(s) {
  const p = { ...REG, rotY: LABEL_FACING, rotZ: 0, fill: FILL_FULL, appear: 1, label: true, ring: 0 };

  if (s < 0) {
    // 1. Register (lead-in): the tube fades up, then turns its label into view
    const t = s + 0.5; // 0..0.5
    p.appear = smooth(0, 0.25, t);
    p.y = REG.y - 0.35 * (1 - p.appear);
    p.rotY = LABEL_FACING - 1.6 * (1 - smooth(0.15, 0.5, t));
    p.label = s > -0.2;
    return p;
  }

  if (s < 1) {
    // 2. Store: across first, then down into box A's slot
    const t = s;
    const tx = 1 - (1 - t) ** 3;
    p.x = lerp(REG.x, A_X, tx);
    p.z = lerp(REG.z, A_Z, tx);
    p.y = lerp(REG.y, SEATED_Y, t * t);
    p.scale = lerp(REG.scale, SEATED_SCALE, smooth(0, 1, t));
    return p;
  }

  p.scale = SEATED_SCALE;
  p.z = A_Z;

  if (s < 2) {
    // 3. Transfer: lift out, slide across, drop into box B
    const t = s - 1;
    const slide = smooth(0.25, 0.75, t);
    p.x = lerp(A_X, B_X, slide);
    p.z = lerp(A_Z, B_Z, slide);
    p.y = SEATED_Y + LIFT * (smooth(0, 0.3, t) - smooth(0.7, 1, t));
    p.rotZ = -0.12 * Math.sin(Math.PI * slide); // a slight lean while moving
    return p;
  }

  p.x = B_X;
  p.z = B_Z;

  if (s < 3) {
    // 4. Experiment: rise, tilt as if being sampled, liquid level drops
    const t = s - 2;
    const tilt = smooth(0.4, 1, t);
    p.y = lerp(SEATED_Y, EXP_Y, smooth(0, 0.55, t));
    p.x = B_X - 0.25 * tilt;
    p.rotZ = EXP_TILT * tilt;
    p.fill = lerp(FILL_FULL, FILL_USED, smooth(0.5, 1, t));
    return p;
  }

  // 5. Audit: straighten, settle back into the slot, the check ring appears
  const t = clamp(s - 3, 0, 1);
  const upright = smooth(0, 0.45, t);
  p.rotZ = EXP_TILT * (1 - upright);
  p.x = B_X - 0.25 * (1 - upright);
  p.y = lerp(EXP_Y, SEATED_Y, smooth(0.3, 0.85, t));
  p.fill = FILL_USED;
  p.ring = smooth(0.7, 1, t);
  return p;
}

function StoryTube({ getProgress, reduced, colors }) {
  const pivot = useRef(); // at the tube's centre, so tilting looks natural
  const ring = useRef();
  const ringMat = useRef();
  const story = useRef(null);
  const shown = useRef({ label: true, fill: FILL_FULL });
  const [label, setLabel] = useState(true);
  const [fill, setFill] = useState(FILL_FULL);
  const { invalidate } = useThree();

  useFrame((_, delta) => {
    const raw = getProgress() * STEP_COUNT - 0.5;
    const target = reduced ? Math.round(clamp(raw, 0, LAST)) : clamp(raw, -0.5, LAST);

    if (story.current == null || reduced) {
      story.current = target;
    } else {
      const diff = target - story.current;
      if (Math.abs(diff) < 0.0005) story.current = target;
      else {
        story.current += diff * (1 - Math.exp(-5 * Math.min(delta, 0.05)));
        invalidate();
      }
    }

    const p = poseAt(story.current);
    const g = pivot.current;
    if (g) {
      const scale = p.scale * Math.max(p.appear, 0.0001);
      g.visible = p.appear > 0.01;
      g.position.set(p.x, p.y + TUBE_HALF * scale, p.z);
      g.rotation.set(0, 0, p.rotZ);
      g.children[0].rotation.y = p.rotY;
      g.scale.setScalar(scale);
    }
    if (ring.current && ringMat.current) {
      ring.current.visible = p.ring > 0.01;
      ring.current.scale.setScalar(0.75 + 0.25 * p.ring);
      ringMat.current.opacity = 0.9 * p.ring;
    }

    // Label and liquid level are React props: only update when they change
    const q = Math.round(p.fill * 50) / 50;
    if (shown.current.label !== p.label) { shown.current.label = p.label; setLabel(p.label); }
    if (shown.current.fill !== q) { shown.current.fill = q; setFill(q); }
  });

  return (
    <>
      <group ref={pivot}>
        <group>
          <TubeModel
            position={[0, -TUBE_HALF, 0]}
            fill={fill}
            color={colors.typeColor(TUBE_TYPE)}
            glassColor={colors.glass}
            label={label ? TUBE_ID : undefined}
          />
        </group>
      </group>

      {/* Audit: a quiet "verified" ring around the slot */}
      <mesh ref={ring} position={[B_X, BOX_TOP + 0.012, B_Z]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <torusGeometry args={[0.42, 0.035, 12, 56]} />
        <meshStandardMaterial ref={ringMat} color={colors.success} roughness={0.5} transparent opacity={0} depthWrite={false} />
      </mesh>
    </>
  );
}

/** Scroll only asks for a new frame, and only while the canvas is on screen. */
function ScrollInvalidate({ targetRef }) {
  const { invalidate } = useThree();
  useEffect(() => {
    let visible = true;
    const io = 'IntersectionObserver' in window
      ? new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          if (visible) invalidate();
        })
      : null;
    if (io && targetRef.current) io.observe(targetRef.current);
    const onScroll = () => { if (visible) invalidate(); };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      io?.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [invalidate, targetRef]);
  return null;
}

/* Keep both boxes and the floating tube in frame for any canvas shape */
const LOOK_AT = [0, 1.05, 0];
const VIEW_DIR = (() => {
  const v = [0.12, 0.45, 1];
  const len = Math.hypot(...v);
  return v.map((n) => n / len);
})();
function FitCamera() {
  const { camera, size, invalidate } = useThree();
  useEffect(() => {
    const aspect = size.width / Math.max(size.height, 1);
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const dist = 1.06 * Math.max(2.0 / tan, 3.35 / (tan * aspect));
    camera.position.set(
      LOOK_AT[0] + VIEW_DIR[0] * dist,
      LOOK_AT[1] + VIEW_DIR[1] * dist,
      LOOK_AT[2] + VIEW_DIR[2] * dist,
    );
    camera.lookAt(...LOOK_AT);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, invalidate]);
  return null;
}

export default function ScrollStory3D({ getProgress, className = '' }) {
  const colors = useSceneColors();
  const reduced = useReducedMotion();
  const wrapRef = useRef(null);

  return (
    <div ref={wrapRef} className={className}>
      <Canvas3D
        className="w-full h-full"
        ariaLabel="3D illustration: a sample tube is registered, stored in a box, moved to a second box, sampled and verified"
        frameloop="demand"
        camera={{ position: [0, 6, 12], fov: 30 }}
        fallback={null}
      >
        <StudioLights isDark={colors.isDark} />
        <FitCamera />
        <ScrollInvalidate targetRef={wrapRef} />
        <CryoBoxModel rows={BOX_ROWS} cols={BOX_COLS} tubes={BOX_A_TUBES} colors={colors} position={[BOX_A_X, 0, 0]} scale={BOX_SCALE} reduced={reduced} />
        <CryoBoxModel rows={BOX_ROWS} cols={BOX_COLS} tubes={BOX_B_TUBES} colors={colors} position={[BOX_B_X, 0, 0]} scale={BOX_SCALE} reduced={reduced} />
        <StoryTube getProgress={getProgress} reduced={reduced} colors={colors} />
        <ContactShadows position={[0, -0.01, 0]} opacity={colors.isDark ? 0.5 : 0.3} scale={12} blur={2.4} far={4} resolution={512} color={colors.isDark ? '#000000' : '#0f172a'} />
      </Canvas3D>
    </div>
  );
}
