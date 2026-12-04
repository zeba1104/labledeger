/**
 * 3D About Us showcase: a steady, studio-lit cryogenic sample box and glass
 * specimen vials. Uses frameloop="demand" with OrbitControls so it renders like
 * a crisp, interactive 3D studio photograph without continuous spinning or
 * floating animations.
 */
import React, { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import { Canvas3D, StudioLights, useSceneColors, useReducedMotion } from './core';
import CryoBoxModel from './CryoBoxModel';

const ABOUT_DEMO_TUBES = [
  [0, 0, 'Blood'], [0, 1, 'Blood'], [0, 2, 'Plasma'], [0, 4, 'DNA'], [0, 5, 'DNA'], [0, 6, 'RNA'],
  [1, 0, 'Blood'], [1, 1, 'Plasma'], [1, 3, 'Serum'], [1, 4, 'DNA'], [1, 6, 'RNA'],
  [2, 0, 'Cell Culture'], [2, 2, 'Serum'], [2, 3, 'Serum'], [2, 5, 'Proteins'],
  [3, 1, 'Cell Culture'], [3, 2, 'Saliva'], [3, 4, 'Enzyme'], [3, 5, 'Proteins'], [3, 6, 'Tissue'],
  [4, 0, 'Blood'], [4, 3, 'Saliva'], [4, 6, 'Tissue'],
].map(([row, col, type], i) => ({ _id: `about-${i}`, row, col, type }));

function FitAboutCamera() {
  const { camera, size, invalidate } = useThree();
  useEffect(() => {
    const aspect = size.width / Math.max(size.height, 1);
    const k = aspect < 1.3 ? 1.3 / aspect : 1;
    camera.position.set(5.2 * k, 6.4 * k, 9.6 * k);
    camera.lookAt(0, -0.2, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, invalidate]);
  return null;
}

export default function AboutLabScene({ className = '' }) {
  const colors = useSceneColors();
  const reduced = useReducedMotion();

  return (
    <div className={className}>
      <Canvas3D
        className="w-full h-full"
        ariaLabel="Interactive 3D cryogenic specimen box with colour-coded sample tubes"
        frameloop="demand"
        camera={{ position: [5.2, 6.4, 9.6], fov: 30 }}
      >
        <StudioLights isDark={colors.isDark} />
        <FitAboutCamera />
        <group rotation={[0.04, -0.52, 0]}>
          <CryoBoxModel
            rows={5}
            cols={7}
            tubes={ABOUT_DEMO_TUBES}
            colors={colors}
            openOnClick
            reduced={reduced}
            position={[0, -0.55, 0]}
            scale={0.95}
          />
        </group>
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          minPolarAngle={0.35}
          maxPolarAngle={Math.PI / 2.15}
        />
        <ContactShadows
          position={[0, -0.58, 0]}
          opacity={colors.isDark ? 0.55 : 0.32}
          scale={15}
          blur={2.4}
          far={4}
          resolution={512}
          color={colors.isDark ? '#000000' : '#0f172a'}
        />
      </Canvas3D>
    </div>
  );
}
