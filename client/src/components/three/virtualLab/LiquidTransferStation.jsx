/**
 * Station 1: Direct 3D Liquid Transfer
 * - Click & drag the source tube (left) in 3D to lift it over the target tube (right).
 * - Tilt happens naturally as you bring the mouth over the target tube (or drag further right).
 * - When tilted past 28° over the target mouth, a 3D curved liquid stream + droplets pour
 *   into the receiving tube, draining source fill, raising target fill, and blending colors.
 */
import React, { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html } from '@react-three/drei';
import gsap from 'gsap';
import TubeModel from '../TubeModel';
import { LAB_COLORS, usePlaneDrag } from './labUtils';

const SOURCE_HOME = new THREE.Vector3(-1.35, 0.16, 0);
const TARGET_HOME = new THREE.Vector3(1.35, 0.16, 0);

function PourStream({ active, startPos, endPos, color }) {
  const meshRef = useRef();
  const dropRef = useRef();

  const curve = useMemo(() => new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3()
  ), []);

  useFrame(({ clock }) => {
    if (!active || !meshRef.current) return;
    const t = clock.getElapsedTime();
    curve.v0.copy(startPos);
    curve.v1.set(
      (startPos.x + endPos.x) * 0.5 + 0.12,
      Math.max(startPos.y, endPos.y) - 0.15,
      (startPos.z + endPos.z) * 0.5
    );
    curve.v2.copy(endPos);

    const newGeo = new THREE.TubeGeometry(curve, 18, 0.042 + Math.sin(t * 16) * 0.005, 10, false);
    meshRef.current.geometry.dispose();
    meshRef.current.geometry = newGeo;

    if (dropRef.current) {
      const p = (t * 2.4) % 1;
      const pt = curve.getPoint(p);
      dropRef.current.position.copy(pt);
    }
  });

  if (!active) return null;

  return (
    <group>
      <mesh ref={meshRef}>
        <tubeGeometry args={[curve, 16, 0.042, 10, false]} />
        <meshPhysicalMaterial
          color={color}
          roughness={0.08}
          transmission={0.35}
          transparent
          opacity={0.88}
        />
      </mesh>
      <mesh ref={dropRef}>
        <sphereGeometry args={[0.055, 12, 12]} />
        <meshStandardMaterial color={color} roughness={0.1} />
      </mesh>
    </group>
  );
}

export default function LiquidTransferStation({ onOrbitLock, onStatus }) {
  const { invalidate } = useThree();
  const sourceGroup = useRef();
  const [sourceFill, setSourceFill] = useState(0.85);
  const [targetFill, setTargetFill] = useState(0.18);
  const [pouring, setPouring] = useState(false);

  const sourcePos = useRef(SOURCE_HOME.clone());
  const sourceTilt = useRef(0);
  const pouringRef = useRef(false);
  const sourceFillRef = useRef(0.85);
  const targetFillRef = useRef(0.18);

  const sourceColor = LAB_COLORS.red;
  const targetColorBase = useMemo(() => new THREE.Color(LAB_COLORS.blue), []);
  const sourceColorObj = useMemo(() => new THREE.Color(LAB_COLORS.red), []);

  const targetColorHex = useMemo(() => {
    const mixRatio = Math.min(1, Math.max(0, (targetFill - 0.18) / 0.65));
    return '#' + targetColorBase.clone().lerp(sourceColorObj, mixRatio * 0.82).getHexString();
  }, [targetFill, targetColorBase, sourceColorObj]);

  const verticalPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), []);
  const dragOffset = useRef(new THREE.Vector3());

  const { startDrag } = usePlaneDrag({
    onOrbitLock,
    onStart: (pt) => {
      dragOffset.current.copy(sourcePos.current).sub(pt);
      onStatus?.('Drag tube over the right vial to tilt & pour');
    },
    onDrag: (pt) => {
      const next = pt.add(dragOffset.current);
      next.x = THREE.MathUtils.clamp(next.x, -2.6, 2.2);
      next.y = THREE.MathUtils.clamp(next.y, 0.16, 4.1);
      next.z = 0;
      sourcePos.current.copy(next);

      // Natural tilt as user brings source tube near/above target tube
      const distToTargetX = next.x - TARGET_HOME.x;
      if (next.y > 2.1 && distToTargetX > -1.8 && distToTargetX < 0.7) {
        const tiltFactor = THREE.MathUtils.clamp((next.x - (-0.6)) / 1.4, 0, 1);
        sourceTilt.current = -tiltFactor * 1.18; // tilt right toward target mouth
      } else {
        sourceTilt.current = THREE.MathUtils.lerp(sourceTilt.current, 0, 0.2);
      }
      invalidate();
    },
    onEnd: () => {
      // If released away from pour, return smoothly to home stand
      gsap.to(sourcePos.current, {
        x: SOURCE_HOME.x,
        y: SOURCE_HOME.y,
        z: SOURCE_HOME.z,
        duration: 0.65,
        ease: 'power3.out',
        onUpdate: () => invalidate(),
      });
      gsap.to(sourceTilt, {
        current: 0,
        duration: 0.5,
        ease: 'power2.out',
        onUpdate: () => invalidate(),
      });
      pouringRef.current = false;
      setPouring(false);
    },
  });

  const streamStart = useRef(new THREE.Vector3());
  const streamEnd = useRef(new THREE.Vector3(TARGET_HOME.x, TARGET_HOME.y + 2.55, 0));

  useFrame((_, delta) => {
    if (!sourceGroup.current) return;
    sourceGroup.current.position.lerp(sourcePos.current, Math.min(1, delta * 18));
    sourceGroup.current.rotation.z = THREE.MathUtils.lerp(
      sourceGroup.current.rotation.z,
      sourceTilt.current,
      Math.min(1, delta * 12)
    );

    const isAboveTarget =
      sourceGroup.current.position.y > 2.25 &&
      sourceGroup.current.position.x > -0.35 &&
      sourceGroup.current.position.x < 1.35;
    const isTiltedEnough = sourceGroup.current.rotation.z < -0.52;
    const canPour = isAboveTarget && isTiltedEnough && sourceFillRef.current > 0.08 && targetFillRef.current < 0.92;

    if (canPour !== pouringRef.current) {
      pouringRef.current = canPour;
      setPouring(canPour);
    }

    if (canPour) {
      const rate = delta * 0.26;
      sourceFillRef.current = Math.max(0.06, sourceFillRef.current - rate);
      targetFillRef.current = Math.min(0.92, targetFillRef.current + rate);
      setSourceFill(Number(sourceFillRef.current.toFixed(3)));
      setTargetFill(Number(targetFillRef.current.toFixed(3)));

      // Mouth world position of tilted tube (body length ~2.65 along local +Y)
      const angle = sourceGroup.current.rotation.z;
      const mouthLocalX = -Math.sin(angle) * 2.62;
      const mouthLocalY = Math.cos(angle) * 2.62;
      streamStart.current.set(
        sourceGroup.current.position.x + mouthLocalX,
        sourceGroup.current.position.y + mouthLocalY,
        0
      );
      streamEnd.current.set(TARGET_HOME.x, TARGET_HOME.y + 0.3 + targetFillRef.current * 2.0, 0);
      invalidate();
    }
  });

  const handleReset = (e) => {
    e.stopPropagation();
    sourceFillRef.current = 0.85;
    targetFillRef.current = 0.18;
    setSourceFill(0.85);
    setTargetFill(0.18);
    pouringRef.current = false;
    setPouring(false);
    gsap.to(sourcePos.current, { x: SOURCE_HOME.x, y: SOURCE_HOME.y, z: SOURCE_HOME.z, duration: 0.5 });
    gsap.to(sourceTilt, { current: 0, duration: 0.4 });
    onStatus?.('Vials reset — drag the left red tube over the right blue tube');
    invalidate();
  };

  return (
    <group>
      {/* Bench surface */}
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <boxGeometry args={[7.5, 0.12, 3.6]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.55} metalness={0.08} />
      </mesh>

      {/* Two stainless tube stands */}
      {[SOURCE_HOME.x, TARGET_HOME.x].map((xPos, idx) => (
        <group key={xPos} position={[xPos, 0.08, 0]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[0.52, 0.58, 0.16, 32]} />
            <meshStandardMaterial color={idx === 0 ? LAB_COLORS.navy : '#334155'} roughness={0.35} metalness={0.5} />
          </mesh>
          <mesh position={[0, 0.085, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.37, 0.43, 32]} />
            <meshStandardMaterial color={idx === 0 ? LAB_COLORS.red : LAB_COLORS.blue} />
          </mesh>
        </group>
      ))}

      {/* Draggable Source Tube (open cap for pouring) */}
      <group
        ref={sourceGroup}
        position={[SOURCE_HOME.x, SOURCE_HOME.y, SOURCE_HOME.z]}
        onPointerDown={(e) => startDrag(e, verticalPlane)}
        onPointerOver={() => { document.body.style.cursor = 'grab'; }}
        onPointerOut={() => { document.body.style.cursor = 'auto'; }}
      >
        <TubeModel
          color={sourceColor}
          fill={sourceFill}
          open={true}
          gravityLiquid={true}
          label="SRC-01"
          interactive={false}
        />
      </group>

      {/* Receiving Target Tube */}
      <group position={[TARGET_HOME.x, TARGET_HOME.y, TARGET_HOME.z]}>
        <TubeModel
          color={targetColorHex}
          fill={targetFill}
          open={true}
          gravityLiquid={true}
          label="DST-02"
          interactive={false}
        />
      </group>

      {/* Dynamic Pour Stream */}
      <PourStream
        active={pouring}
        startPos={streamStart.current}
        endPos={streamEnd.current}
        color={sourceColor}
      />

      {/* Minimal in-scene Reset trigger */}
      <Html position={[0, 0.25, 1.5]} center>
        <div className="flex items-center gap-2 pointer-events-auto select-none">
          <span className="px-2.5 py-1 rounded-full bg-white/90 border border-slate-200 text-[11px] font-mono font-semibold text-slate-700 shadow-sm">
            SRC {Math.round(sourceFill * 100)}% → DST {Math.round(targetFill * 100)}%
          </span>
          <button
            type="button"
            onClick={handleReset}
            className="px-2.5 py-1 rounded-full bg-slate-900 text-white text-[11px] font-semibold hover:bg-red-600 transition-colors shadow-sm"
          >
            Reset
          </button>
        </div>
      </Html>

      <ContactShadows position={[0, 0.015, 0]} opacity={0.35} scale={8} blur={2.2} />
    </group>
  );
}
