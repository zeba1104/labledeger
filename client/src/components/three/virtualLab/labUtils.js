/**
 * Shared 3D interaction utilities for the Virtual Laboratory simulation:
 *  - usePlaneDrag: smooth pointer raycasting onto an arbitrary 3D plane
 *  - getSoftParticleTexture: radial-gradient sprite texture for cold vapor & mist
 *  - LAB_COLORS: consistent LabLedger red / navy / white / grey palette
 */
import { useCallback, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';

export const LAB_COLORS = {
  red: '#dc2626',
  redLight: '#ef4444',
  navy: '#0f172a',
  navyMid: '#1e293b',
  slate: '#475569',
  grey: '#cbd5e1',
  light: '#f8fafc',
  white: '#ffffff',
  emerald: '#10b981',
  blue: '#3b82f6',
  amber: '#f59e0b',
  violet: '#8b5cf6',
};

let cachedParticleTex = null;
export function getSoftParticleTexture() {
  if (cachedParticleTex) return cachedParticleTex;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  grad.addColorStop(0.4, 'rgba(226, 232, 240, 0.45)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  cachedParticleTex = new THREE.CanvasTexture(canvas);
  return cachedParticleTex;
}

/**
 * Raycast pointer dragging onto a 3D plane without fighting OrbitControls.
 * Calls `onDrag(point, delta, event)` while dragging and `onEnd(point)` on release.
 */
export function usePlaneDrag({
  planeNormal = new THREE.Vector3(0, 1, 0),
  planeConstant = 0,
  onStart,
  onDrag,
  onEnd,
  onOrbitLock,
}) {
  const { camera, gl } = useThree();
  const dragging = useRef(false);
  const raycaster = useRef(new THREE.Raycaster());
  const pointer = useRef(new THREE.Vector2());
  const plane = useRef(new THREE.Plane(planeNormal.clone().normalize(), planeConstant));
  const hit = useRef(new THREE.Vector3());
  const prevHit = useRef(new THREE.Vector3());

  useEffect(() => {
    plane.current.set(planeNormal.clone().normalize(), planeConstant);
  }, [planeNormal, planeConstant]);

  const projectPointer = useCallback((clientX, clientY) => {
    const rect = gl.domElement.getBoundingClientRect();
    pointer.current.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.current.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.current.setFromCamera(pointer.current, camera);
    return raycaster.current.ray.intersectPlane(plane.current, hit.current);
  }, [camera, gl]);

  useEffect(() => {
    const onMove = (e) => {
      if (!dragging.current) return;
      const pt = projectPointer(e.clientX, e.clientY);
      if (!pt) return;
      const delta = pt.clone().sub(prevHit.current);
      prevHit.current.copy(pt);
      onDrag?.(pt.clone(), delta, e);
    };

    const onUp = (e) => {
      if (!dragging.current) return;
      dragging.current = false;
      onOrbitLock?.(false);
      document.body.style.cursor = 'auto';
      const pt = projectPointer(e.clientX, e.clientY);
      onEnd?.(pt ? pt.clone() : prevHit.current.clone());
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [onDrag, onEnd, onOrbitLock, projectPointer]);

  const startDrag = useCallback((e, dynamicPlane) => {
    e.stopPropagation();
    if (dynamicPlane) {
      plane.current.copy(dynamicPlane);
    }
    const pt = projectPointer(e.clientX, e.clientY);
    if (!pt) return;
    dragging.current = true;
    prevHit.current.copy(pt);
    onOrbitLock?.(true);
    document.body.style.cursor = 'grabbing';
    onStart?.(pt.clone(), e);
  }, [onOrbitLock, onStart, projectPointer]);

  return { startDrag, isDragging: dragging };
}
