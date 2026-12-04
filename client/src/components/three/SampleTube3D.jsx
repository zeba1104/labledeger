/**
 * The sample as a 3D tube: cap and liquid in the sample-type colour, liquid
 * level = remaining quantity, sample ID printed on the label.
 * Drag to turn it; it turns slowly on its own unless reduced motion is on.
 */
import React, { useState } from 'react';
import { OrbitControls, ContactShadows } from '@react-three/drei';
import { Canvas3D, StudioLights, useSceneColors, useReducedMotion, useHoverCursor } from './core';
import TubeModel from './TubeModel';
import { getTubeFill } from '../../lib/tube';

export default function SampleTube3D({ sample, className = '' }) {
  const colors = useSceneColors();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  useHoverCursor(hovered);
  const fill = getTubeFill(sample);

  return (
    <Canvas3D
      className={className}
      ariaLabel={`3D tube for ${sample?.sampleId || 'sample'}${fill.fill != null ? `, about ${Math.round(fill.fill * 100)}% full` : ''}. Click to ${open ? 'cap' : 'open'} tube.`}
      frameloop={reduced ? 'demand' : 'always'}
      camera={{ position: [0, 1.6, 6.2], fov: 30 }}
      fallback={null}
    >
      <StudioLights isDark={colors.isDark} />
      <TubeModel
        position={[0, -1.25, 0]}
        rotation={[0, -0.6, 0]}
        fill={fill.fill ?? 0}
        color={colors.typeColor(sample?.type)}
        glassColor={colors.glass}
        label={sample?.sampleId}
        open={open}
        highlight={hovered}
        reduced={reduced}
        onPointerOver={(e) => { e.stopPropagation(); setHovered(true); }}
        onPointerOut={(e) => { e.stopPropagation(); setHovered(false); }}
        onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
      />
      <ContactShadows position={[0, -1.26, 0]} opacity={colors.isDark ? 0.5 : 0.3} scale={4} blur={2.2} far={2} resolution={256} />
      <OrbitControls
        enableZoom={false}
        enablePan={false}
        autoRotate={!reduced}
        autoRotateSpeed={1.4}
        minPolarAngle={Math.PI / 3}
        maxPolarAngle={Math.PI / 1.9}
        target={[0, 0, 0]}
      />
    </Canvas3D>
  );
}
