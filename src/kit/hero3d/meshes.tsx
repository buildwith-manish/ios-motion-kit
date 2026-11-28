import React, {useMemo} from 'react';
import * as THREE from 'three';
import {barGrow, barHeights} from './pure';

export interface HeroColors {lift: string; deep: string; text: string; accent: string}

/** Rounded slab (XY outline extruded along Z), centred on its bounding box. */
export const roundedSlab = (w: number, h: number, r: number, d: number, bevel = 0.02): THREE.ExtrudeGeometry => {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, {depth: d, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 14});
  g.center();
  return g;
};

export const Card: React.FC<{c: HeroColors}> = ({c}) => {
  const body = useMemo(() => roundedSlab(2.6, 1.62, 0.17, 0.07), []);
  const stripe = useMemo(() => roundedSlab(0.5, 0.07, 0.03, 0.01, 0.005), []);
  return (
    <group>
      <mesh geometry={body}><meshPhysicalMaterial color={c.lift} metalness={0.65} roughness={0.28} clearcoat={1} clearcoatRoughness={0.12} envMapIntensity={1.1} /></mesh>
      <mesh geometry={stripe} position={[-0.8, 0.5, 0.075]}><meshStandardMaterial color={c.accent} emissive={c.accent} emissiveIntensity={0.35} metalness={0.2} roughness={0.4} /></mesh>
    </group>
  );
};

export const Coin: React.FC<{c: HeroColors}> = ({c}) => (
  <group rotation={[Math.PI / 2, 0, 0]}>
    <mesh><cylinderGeometry args={[1, 1, 0.16, 72]} /><meshPhysicalMaterial color={c.accent} metalness={0.95} roughness={0.26} clearcoat={0.6} envMapIntensity={1.4} /></mesh>
    {[0.095, -0.095].map((y) => (
      <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.72, 0.045, 16, 72]} /><meshPhysicalMaterial color={c.accent} metalness={0.95} roughness={0.18} envMapIntensity={1.6} /></mesh>
    ))}
  </group>
);

export const BarStack: React.FC<{c: HeroColors; values: number[]; frame: number; start: number}> = ({c, values, frame, start}) => {
  const hs = useMemo(() => barHeights(values), [values]);
  const geoms = useMemo(() => hs.map((h) => roundedSlab(0.42, h, 0.08, 0.42, 0.02)), [hs]);
  const gap = 0.62, x0 = -((hs.length - 1) * gap) / 2;
  return (
    <group>
      {hs.map((h, i) => {
        const g = Math.max(0.001, barGrow(frame, i, start));
        return (
          <mesh key={i} geometry={geoms[i]} position={[x0 + i * gap, -0.9 + (h * g) / 2, 0]} scale={[1, g, 1]}>
            <meshPhysicalMaterial color={i === hs.length - 1 ? c.accent : c.lift} metalness={0.5} roughness={0.3} clearcoat={0.8} envMapIntensity={1.1} />
          </mesh>
        );
      })}
    </group>
  );
};
