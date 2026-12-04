/**
 * Station 7: Free Movement 3D Laboratory Room
 * - Full 3D laboratory room with Cryo Freezer, Robotic Workbench, Cryo Rack & Microscope.
 * - Supports Orbit, Zoom, Right-Click Pan, and WASD / Arrow Keys for free navigation.
 * - Click any glowing station marker in the room to jump directly into that station.
 */
import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html } from '@react-three/drei';
import TubeModel from '../TubeModel';
import { LAB_COLORS } from './labUtils';

export default function FreeExploreStation({ controlsRef, onSelectStation }) {
  const { camera, invalidate } = useThree();
  const keys = useRef({});

  useEffect(() => {
    const onDown = (e) => { keys.current[e.code] = true; };
    const onUp = (e) => { keys.current[e.code] = false; };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  useFrame((_, delta) => {
    const k = keys.current;
    const speed = 5.2 * delta;
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

    let moved = false;
    const deltaVec = new THREE.Vector3();
    if (k.KeyW || k.ArrowUp) { deltaVec.addScaledVector(forward, speed); moved = true; }
    if (k.KeyS || k.ArrowDown) { deltaVec.addScaledVector(forward, -speed); moved = true; }
    if (k.KeyD || k.ArrowRight) { deltaVec.addScaledVector(right, speed); moved = true; }
    if (k.KeyA || k.ArrowLeft) { deltaVec.addScaledVector(right, -speed); moved = true; }

    if (moved) {
      camera.position.add(deltaVec);
      if (controlsRef?.current) {
        controlsRef.current.target.add(deltaVec);
        controlsRef.current.update();
      }
      invalidate();
    }
  });

  return (
    <group>
      {/* Laboratory Floor */}
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <boxGeometry args={[14, 0.1, 10]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.6} />
      </mesh>
      <gridHelper args={[14, 14, '#cbd5e1', '#e2e8f0']} position={[0, 0.01, 0]} />

      {/* Back Lab Wall */}
      <mesh position={[0, 2.4, -4.5]} receiveShadow>
        <boxGeometry args={[14, 4.8, 0.2]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.7} />
      </mesh>
      {/* LabLedger Navy Accent Stripe */}
      <mesh position={[0, 3.6, -4.38]}>
        <boxGeometry args={[14, 0.35, 0.05]} />
        <meshStandardMaterial color={LAB_COLORS.navy} />
      </mesh>

      {/* Station A: -80°C Cryo Freezer (Back Left) */}
      <group position={[-4.2, 1.75, -3.2]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[2.1, 3.5, 1.4]} />
          <meshStandardMaterial color={LAB_COLORS.white} roughness={0.35} />
        </mesh>
        <mesh position={[0, 1.25, 0.72]}>
          <boxGeometry args={[1.8, 0.5, 0.04]} />
          <meshStandardMaterial color={LAB_COLORS.navy} />
        </mesh>
        <mesh position={[0.75, 0, 0.78]}>
          <boxGeometry args={[0.1, 0.9, 0.1]} />
          <meshStandardMaterial color={LAB_COLORS.red} />
        </mesh>
        <Html position={[0, 2.15, 0]} center>
          <button
            type="button"
            onClick={() => onSelectStation('freezer')}
            className="px-2.5 py-1 rounded-full bg-slate-900 hover:bg-red-600 text-white text-[10px] font-semibold shadow-md whitespace-nowrap transition-colors"
          >
            -80°C Cryo Freezer →
          </button>
        </Html>
      </group>

      {/* Station B: Center Wet Bench (Liquid Transfer & Sorting) */}
      <group position={[0, 0.45, -0.5]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[4.4, 0.9, 2.0]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.45} />
        </mesh>
        <group position={[-1.0, 0.45, 0]} scale={0.48}>
          <TubeModel color={LAB_COLORS.red} fill={0.82} label="SRC" interactive={false} />
        </group>
        <group position={[0.0, 0.45, 0]} scale={0.48}>
          <TubeModel color={LAB_COLORS.blue} fill={0.45} label="DST" interactive={false} />
        </group>
        <group position={[1.0, 0.45, 0]} scale={0.48}>
          <TubeModel color={LAB_COLORS.emerald} fill={0.75} label="ENZ" interactive={false} />
        </group>
        <Html position={[0, 2.1, 0]} center>
          <button
            type="button"
            onClick={() => onSelectStation('liquid')}
            className="px-2.5 py-1 rounded-full bg-red-600 hover:bg-red-700 text-white text-[10px] font-semibold shadow-md whitespace-nowrap transition-colors"
          >
            Liquid Transfer Bench →
          </button>
        </Html>
      </group>

      {/* Station C: Robotic Arm Cell (Right) */}
      <group position={[4.2, 0.45, -1.6]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[2.6, 0.9, 2.6]} />
          <meshStandardMaterial color={LAB_COLORS.navy} roughness={0.4} />
        </mesh>
        <mesh position={[0, 1.0, 0]} castShadow>
          <cylinderGeometry args={[0.35, 0.42, 1.1, 24]} />
          <meshStandardMaterial color={LAB_COLORS.white} />
        </mesh>
        <mesh position={[0.5, 1.6, 0]} rotation={[0, 0, -0.5]} castShadow>
          <boxGeometry args={[0.2, 1.2, 0.2]} />
          <meshStandardMaterial color={LAB_COLORS.red} />
        </mesh>
        <Html position={[0, 2.5, 0]} center>
          <button
            type="button"
            onClick={() => onSelectStation('robot')}
            className="px-2.5 py-1 rounded-full bg-slate-900 hover:bg-red-600 text-white text-[10px] font-semibold shadow-md whitespace-nowrap transition-colors"
          >
            Robotic Arm Cell →
          </button>
        </Html>
      </group>

      {/* Station D: Microscope Island (Front Left) */}
      <group position={[-3.6, 0.45, 2.0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[2.2, 0.9, 1.8]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.45} />
        </mesh>
        <group position={[0, 0.45, 0]} scale={0.46}>
          <TubeModel color={LAB_COLORS.violet} fill={0.8} label="MICRO" interactive={false} />
        </group>
        <Html position={[0, 1.95, 0]} center>
          <button
            type="button"
            onClick={() => onSelectStation('microscope')}
            className="px-2.5 py-1 rounded-full bg-slate-900 hover:bg-red-600 text-white text-[10px] font-semibold shadow-md whitespace-nowrap transition-colors"
          >
            Microscopic Explorer →
          </button>
        </Html>
      </group>

      <ContactShadows position={[0, 0.01, 0]} opacity={0.3} scale={14} blur={2.4} />
    </group>
  );
}
