/**
 * Station 5: Microscopic Sample Exploration
 * - Click the specimen vial on the stage (or "Enter Sample") to dive smoothly inside via GSAP.
 * - Inside mode renders a 3D volumetric particle & cellular environment:
 *   double-helix DNA strands, biconcave erythrocytes, enzyme clusters, and suspended micro-beads.
 * - Hover/click any particle to inspect its biological tag while orbiting/zooming freely inside.
 */
import React, { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html } from '@react-three/drei';
import gsap from 'gsap';
import TubeModel from '../TubeModel';
import { LAB_COLORS } from './labUtils';

function DnaHelix({ position, onSelect }) {
  const ref = useRef();
  const pairs = useMemo(() => Array.from({ length: 10 }, (_, i) => i), []);

  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.rotation.y = clock.getElapsedTime() * 0.45;
      ref.current.position.y = position[1] + Math.sin(clock.getElapsedTime() * 1.1 + position[0]) * 0.15;
    }
  });

  return (
    <group
      ref={ref}
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect('dsDNA Double Helix · 14.2 kb');
      }}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      {pairs.map((i) => {
        const y = (i - 4.5) * 0.24;
        const a = i * 0.62;
        const x = Math.cos(a) * 0.35;
        const z = Math.sin(a) * 0.35;
        return (
          <group key={i} position={[0, y, 0]}>
            <mesh position={[x, 0, z]}>
              <sphereGeometry args={[0.075, 12, 12]} />
              <meshStandardMaterial color={LAB_COLORS.blue} emissive={LAB_COLORS.blue} emissiveIntensity={0.3} />
            </mesh>
            <mesh position={[-x, 0, -z]}>
              <sphereGeometry args={[0.075, 12, 12]} />
              <meshStandardMaterial color={LAB_COLORS.red} emissive={LAB_COLORS.red} emissiveIntensity={0.3} />
            </mesh>
            <mesh rotation={[0, -a, Math.PI / 2]}>
              <cylinderGeometry args={[0.02, 0.02, 0.7, 6]} />
              <meshStandardMaterial color="#e2e8f0" />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function BloodCell({ position, speed, onSelect }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() * speed;
    if (ref.current) {
      ref.current.rotation.x = t * 0.6;
      ref.current.rotation.z = t * 0.4;
      ref.current.position.y = position[1] + Math.sin(t + position[0]) * 0.22;
    }
  });
  return (
    <mesh
      ref={ref}
      position={position}
      scale={[1, 0.42, 1]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect('Erythrocyte (Red Blood Cell) · 7.5 µm');
      }}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      <torusGeometry args={[0.28, 0.14, 14, 28]} />
      <meshStandardMaterial color="#dc2626" roughness={0.35} emissive="#7f1d1d" emissiveIntensity={0.25} />
    </mesh>
  );
}

export default function MicroscopeStation({ onStatus }) {
  const { camera, invalidate } = useThree();
  const [inside, setInside] = useState(false);
  const [inspected, setInspected] = useState('Click any particle inside to identify');
  const ambientParticlesRef = useRef();

  const dust = useMemo(() => {
    const arr = new Float32Array(260 * 3);
    for (let i = 0; i < 260; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 14;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 8 + 2;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }
    return arr;
  }, []);

  useFrame(({ clock }) => {
    if (inside && ambientParticlesRef.current) {
      ambientParticlesRef.current.rotation.y = clock.getElapsedTime() * 0.03;
      invalidate();
    }
  });

  const diveIn = (e) => {
    e?.stopPropagation();
    setInside(true);
    onStatus?.('Inside specimen — orbit, zoom & click DNA or cells to inspect');
    gsap.to(camera.position, {
      x: 0.2,
      y: 2.0,
      z: 3.6,
      duration: 1.1,
      ease: 'power3.inOut',
      onUpdate: () => invalidate(),
    });
  };

  const exitOut = (e) => {
    e?.stopPropagation();
    setInside(false);
    onStatus?.('Click the specimen tube on the microscope stage to dive inside');
    gsap.to(camera.position, {
      x: 0,
      y: 3.2,
      z: 7.4,
      duration: 0.9,
      ease: 'power2.out',
      onUpdate: () => invalidate(),
    });
  };

  return (
    <group>
      {!inside ? (
        <group>
          {/* Microscope Stage */}
          <mesh position={[0, -0.05, 0]} receiveShadow>
            <boxGeometry args={[6.5, 0.12, 4.2]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.1, 0]} castShadow>
            <cylinderGeometry args={[0.9, 1.05, 0.2, 32]} />
            <meshStandardMaterial color={LAB_COLORS.navy} roughness={0.35} metalness={0.5} />
          </mesh>
          <group
            position={[0, 0.2, 0]}
            onClick={diveIn}
            onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
            onPointerOut={() => { document.body.style.cursor = 'auto'; }}
          >
            <TubeModel color={LAB_COLORS.red} fill={0.82} label="SPEC-MICRO" interactive={false} />
          </group>
          <Html position={[0, 0.25, 1.7]} center>
            <button
              type="button"
              onClick={diveIn}
              className="px-3.5 py-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-md transition-colors pointer-events-auto"
            >
              Enter Microscopic View
            </button>
          </Html>
          <ContactShadows position={[0, 0.015, 0]} opacity={0.35} scale={7} blur={2} />
        </group>
      ) : (
        <group>
          <color attach="background" args={['#090d16']} />
          <fogExp2 attach="fog" args={['#090d16', 0.085]} />

          {/* Suspended micro-particles */}
          <points ref={ambientParticlesRef}>
            <bufferGeometry>
              <bufferAttribute attach="attributes-position" count={260} array={dust} itemSize={3} />
            </bufferGeometry>
            <pointsMaterial size={0.08} color="#93c5fd" transparent opacity={0.65} />
          </points>

          <DnaHelix position={[-1.4, 2.0, -0.8]} onSelect={setInspected} />
          <DnaHelix position={[1.8, 2.3, -1.6]} onSelect={setInspected} />

          <BloodCell position={[0.4, 1.6, 0.6]} speed={0.8} onSelect={setInspected} />
          <BloodCell position={[-2.1, 2.7, 0.3]} speed={0.65} onSelect={setInspected} />
          <BloodCell position={[1.4, 1.2, -0.4]} speed={0.95} onSelect={setInspected} />
          <BloodCell position={[-0.4, 2.9, -2.0]} speed={0.72} onSelect={setInspected} />

          {/* Enzyme clusters */}
          {[
            [0.9, 2.6, 0.9],
            [-1.0, 1.1, 1.0],
          ].map((p, idx) => (
            <mesh
              key={idx}
              position={p}
              onClick={(e) => {
                e.stopPropagation();
                setInspected('Taq Polymerase Complex · 94 kDa');
              }}
              onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
              onPointerOut={() => { document.body.style.cursor = 'auto'; }}
            >
              <icosahedronGeometry args={[0.32, 1]} />
              <meshStandardMaterial color={LAB_COLORS.emerald} emissive={LAB_COLORS.emerald} emissiveIntensity={0.35} roughness={0.3} />
            </mesh>
          ))}

          <Html position={[0, 0.3, 1.4]} center>
            <div className="flex items-center gap-2 bg-slate-900/90 border border-slate-700 rounded-full px-3 py-1.5 shadow-lg pointer-events-auto select-none">
              <span className="text-[11px] font-mono text-cyan-300">{inspected}</span>
              <button
                type="button"
                onClick={exitOut}
                className="px-2.5 py-0.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold"
              >
                Exit Sample
              </button>
            </div>
          </Html>
        </group>
      )}
    </group>
  );
}
