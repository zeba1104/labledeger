/**
 * Station 2: Interactive 3D Robotic Arm
 * - Drag the glowing red/navy end-effector puck in 3D space (horizontal X/Z plane).
 * - Use the vertical lift handle (or Shift+Drag) to raise/lower the gripper (Y axis).
 * - Real-time 2-link + base-yaw Inverse Kinematics solver drives shoulder, elbow, and wrist.
 * - Click the gripper claw (or press Space / click any nearby tube) to grip & place tubes
 *   across the 8-slot cryogenic rack.
 */
import React, { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html } from '@react-three/drei';
import TubeModel from '../TubeModel';
import { LAB_COLORS, usePlaneDrag } from './labUtils';

const SLOTS = [
  [-2.2, 1.25], [-1.2, 1.25], [-0.2, 1.25], [0.8, 1.25],
  [-2.2, 2.25], [-1.2, 2.25], [-0.2, 2.25], [0.8, 2.25],
];

const INITIAL_TUBES = [
  { id: 'ARM-01', slot: 0, color: LAB_COLORS.red, fill: 0.72 },
  { id: 'ARM-02', slot: 2, color: LAB_COLORS.blue, fill: 0.65 },
  { id: 'ARM-03', slot: 5, color: LAB_COLORS.emerald, fill: 0.8 },
];

const L1 = 2.4; // upper arm length
const L2 = 2.1; // forearm length
const SHOULDER_Y = 0.85;

export default function RoboticArmStation({ onOrbitLock, onStatus }) {
  const { invalidate } = useThree();
  const [tubes, setTubes] = useState(INITIAL_TUBES);
  const [heldTubeId, setHeldTubeId] = useState(null);
  const [liftY, setLiftY] = useState(2.2);

  const target = useRef(new THREE.Vector3(-1.2, 2.2, 1.25));
  const baseRef = useRef();
  const shoulderRef = useRef();
  const elbowRef = useRef();
  const wristRef = useRef();
  const puckRef = useRef();
  const clawLeft = useRef();
  const clawRight = useRef();
  const heldRef = useRef(null);

  const dragPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), -2.2), []);

  const { startDrag } = usePlaneDrag({
    onOrbitLock,
    onStart: () => {
      dragPlane.constant = -target.current.y;
      onStatus?.('Drag puck to steer arm · Click claw to grip/drop tube');
    },
    onDrag: (pt) => {
      const r = Math.hypot(pt.x, pt.z);
      const maxR = 3.9;
      if (r > maxR) {
        pt.x = (pt.x / r) * maxR;
        pt.z = (pt.z / r) * maxR;
      }
      target.current.x = pt.x;
      target.current.z = pt.z;
      invalidate();
    },
  });

  const toggleGrip = (e) => {
    e?.stopPropagation();
    if (heldRef.current) {
      // Find nearest empty slot within 0.85 units
      let bestSlot = -1;
      let bestDist = 0.9;
      SLOTS.forEach(([sx, sz], idx) => {
        const occupied = tubes.some((t) => t.slot === idx && t.id !== heldRef.current);
        if (occupied) return;
        const d = Math.hypot(target.current.x - sx, target.current.z - sz);
        if (d < bestDist) {
          bestDist = d;
          bestSlot = idx;
        }
      });

      if (bestSlot !== -1) {
        const id = heldRef.current;
        setTubes((prev) => prev.map((t) => (t.id === id ? { ...t, slot: bestSlot } : t)));
        heldRef.current = null;
        setHeldTubeId(null);
        onStatus?.(`Placed ${id} into slot #${bestSlot + 1}`);
      } else {
        onStatus?.('Move over an empty glowing rack slot to release tube');
      }
      invalidate();
      return;
    }

    // Try picking up nearest tube within 0.9 units
    let pick = null;
    let pickDist = 0.95;
    tubes.forEach((t) => {
      const [sx, sz] = SLOTS[t.slot];
      const d = Math.hypot(target.current.x - sx, target.current.z - sz);
      if (d < pickDist && target.current.y < 3.1) {
        pickDist = d;
        pick = t;
      }
    });

    if (pick) {
      heldRef.current = pick.id;
      setHeldTubeId(pick.id);
      target.current.y = Math.max(target.current.y, 2.5);
      setLiftY(target.current.y);
      onStatus?.(`Gripped ${pick.id} — drag to an empty slot & click claw to drop`);
    } else {
      onStatus?.('Position gripper near a tube and lower lift to grip');
    }
    invalidate();
  };

  useFrame((_, delta) => {
    target.current.y = THREE.MathUtils.lerp(target.current.y, liftY, Math.min(1, delta * 12));

    if (puckRef.current) {
      puckRef.current.position.copy(target.current);
    }

    // 2-Link Planar IK + Base Yaw
    const dx = target.current.x;
    const dz = target.current.z;
    const yaw = Math.atan2(dx, dz);
    const horiz = Math.max(0.45, Math.min(L1 + L2 - 0.15, Math.hypot(dx, dz)));
    const dy = target.current.y - SHOULDER_Y;
    const dist = Math.min(L1 + L2 - 0.08, Math.max(0.6, Math.hypot(horiz, dy)));

    const cosElbow = THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2), -1, 1);
    const elbowAngle = Math.PI - Math.acos(cosElbow); // bend forward
    const alpha = Math.atan2(dy, horiz);
    const cosShoulderOffset = THREE.MathUtils.clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
    const shoulderAngle = Math.PI / 2 - (alpha + Math.acos(cosShoulderOffset));

    const k = Math.min(1, delta * 12);
    if (baseRef.current) baseRef.current.rotation.y = THREE.MathUtils.lerp(baseRef.current.rotation.y, yaw, k);
    if (shoulderRef.current) shoulderRef.current.rotation.x = THREE.MathUtils.lerp(shoulderRef.current.rotation.x, shoulderAngle, k);
    if (elbowRef.current) elbowRef.current.rotation.x = THREE.MathUtils.lerp(elbowRef.current.rotation.x, elbowAngle, k);
    if (wristRef.current) {
      const keepVertical = -(shoulderAngle + elbowAngle) + Math.PI;
      wristRef.current.rotation.x = THREE.MathUtils.lerp(wristRef.current.rotation.x, keepVertical, k);
    }

    const clawTarget = heldRef.current ? 0.09 : 0.22;
    if (clawLeft.current && clawRight.current) {
      clawLeft.current.position.x = THREE.MathUtils.lerp(clawLeft.current.position.x, -clawTarget, k);
      clawRight.current.position.x = THREE.MathUtils.lerp(clawRight.current.position.x, clawTarget, k);
    }
  });

  const heldTube = tubes.find((t) => t.id === heldTubeId);

  return (
    <group>
      {/* Lab bench */}
      <mesh position={[0, -0.06, 0.8]} receiveShadow>
        <boxGeometry args={[8.4, 0.12, 5.2]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.55} />
      </mesh>

      {/* 8-Slot Cryo Rack */}
      <group position={[-0.7, 0.14, 1.75]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[4.4, 0.28, 2.2]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.4} metalness={0.12} />
        </mesh>
      </group>

      {SLOTS.map(([sx, sz], idx) => {
        const occupied = tubes.some((t) => t.slot === idx);
        return (
          <mesh key={idx} position={[sx, 0.285, sz]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.24, 0.34, 24]} />
            <meshBasicMaterial color={!occupied && heldTubeId ? LAB_COLORS.red : '#94a3b8'} />
          </mesh>
        );
      })}

      {/* Seated tubes in rack */}
      {tubes
        .filter((t) => t.id !== heldTubeId)
        .map((t) => {
          const [sx, sz] = SLOTS[t.slot];
          return (
            <group key={t.id} position={[sx, 0.28, sz]} scale={0.58}>
              <TubeModel color={t.color} fill={t.fill} label={t.id} interactive={false} />
            </group>
          );
        })}

      {/* Articulated Robotic Arm Base at [0, 0, -1.2] */}
      <group position={[0, 0, -1.2]}>
        <mesh position={[0, 0.2, 0]} castShadow>
          <cylinderGeometry args={[0.68, 0.78, 0.4, 32]} />
          <meshStandardMaterial color={LAB_COLORS.navy} roughness={0.35} metalness={0.55} />
        </mesh>

        {/* Rotating Turret */}
        <group ref={baseRef} position={[0, 0.4, 0]}>
          <mesh position={[0, 0.25, 0]} castShadow>
            <cylinderGeometry args={[0.45, 0.52, 0.5, 28]} />
            <meshStandardMaterial color={LAB_COLORS.white} roughness={0.3} metalness={0.2} />
          </mesh>

          {/* Shoulder */}
          <group ref={shoulderRef} position={[0, 0.45, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.24, 0.24, 0.6, 24]} />
              <meshStandardMaterial color={LAB_COLORS.red} roughness={0.35} />
            </mesh>
            {/* Upper Arm */}
            <mesh position={[0, L1 / 2, 0]} castShadow>
              <boxGeometry args={[0.26, L1, 0.26]} />
              <meshStandardMaterial color={LAB_COLORS.navyMid} roughness={0.35} metalness={0.4} />
            </mesh>

            {/* Elbow */}
            <group ref={elbowRef} position={[0, L1, 0]}>
              <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.2, 0.2, 0.48, 24]} />
                <meshStandardMaterial color={LAB_COLORS.red} roughness={0.35} />
              </mesh>
              {/* Forearm */}
              <mesh position={[0, L2 / 2, 0]} castShadow>
                <boxGeometry args={[0.2, L2, 0.2]} />
                <meshStandardMaterial color={LAB_COLORS.white} roughness={0.3} metalness={0.2} />
              </mesh>

              {/* Wrist & Gripper */}
              <group ref={wristRef} position={[0, L2, 0]}>
                <mesh castShadow>
                  <cylinderGeometry args={[0.16, 0.16, 0.28, 20]} />
                  <meshStandardMaterial color={LAB_COLORS.navy} metalness={0.5} roughness={0.3} />
                </mesh>
                {/* Pneumatic Claw Fingers */}
                <mesh ref={clawLeft} position={[-0.2, 0.28, 0]} castShadow>
                  <boxGeometry args={[0.07, 0.42, 0.14]} />
                  <meshStandardMaterial color={LAB_COLORS.red} roughness={0.3} />
                </mesh>
                <mesh ref={clawRight} position={[0.2, 0.28, 0]} castShadow>
                  <boxGeometry args={[0.07, 0.42, 0.14]} />
                  <meshStandardMaterial color={LAB_COLORS.red} roughness={0.3} />
                </mesh>

                {/* Held tube attached to gripper */}
                {heldTube && (
                  <group position={[0, -1.05, 0]} scale={0.58}>
                    <TubeModel color={heldTube.color} fill={heldTube.fill} label={heldTube.id} interactive={false} />
                  </group>
                )}
              </group>
            </group>
          </group>
        </group>
      </group>

      {/* Draggable 3D End-Effector Target Puck */}
      <group
        ref={puckRef}
        position={[target.current.x, target.current.y, target.current.z]}
        onPointerDown={(e) => startDrag(e, dragPlane)}
        onPointerOver={() => { document.body.style.cursor = 'grab'; }}
        onPointerOut={() => { document.body.style.cursor = 'auto'; }}
      >
        <mesh>
          <sphereGeometry args={[0.26, 20, 20]} />
          <meshStandardMaterial
            color={heldTubeId ? LAB_COLORS.emerald : LAB_COLORS.red}
            emissive={heldTubeId ? LAB_COLORS.emerald : LAB_COLORS.red}
            emissiveIntensity={0.35}
            transparent
            opacity={0.78}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.34, 0.42, 28]} />
          <meshBasicMaterial color={LAB_COLORS.navy} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Clean HUD for Grip & Vertical Height */}
      <Html position={[2.3, 0.4, 2.3]} center>
        <div className="flex flex-col gap-1.5 bg-white/95 border border-slate-200 rounded-2xl p-2.5 shadow-md pointer-events-auto select-none w-44">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
            <span>Arm Height</span>
            <span className="font-mono">{liftY.toFixed(1)}m</span>
          </div>
          <input
            type="range"
            min="1.15"
            max="3.4"
            step="0.05"
            value={liftY}
            onChange={(e) => {
              setLiftY(parseFloat(e.target.value));
              invalidate();
            }}
            className="w-full accent-red-600 cursor-pointer"
          />
          <button
            type="button"
            onClick={toggleGrip}
            className="w-full py-1.5 rounded-xl bg-slate-900 hover:bg-red-600 text-white text-[11px] font-semibold transition-colors"
          >
            {heldTubeId ? `Drop ${heldTubeId}` : 'Grip Nearest Tube'}
          </button>
        </div>
      </Html>

      <ContactShadows position={[0, 0.01, 0.8]} opacity={0.35} scale={9} blur={2} />
    </group>
  );
}
