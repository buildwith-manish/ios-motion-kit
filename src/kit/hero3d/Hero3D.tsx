/**
 * Hero3D: one real-3D hero object (card | coin | barStack) with key + rim light, contact shadow and a soft env reflection.
 * Imports three: import from './hero3d', never from the kit index. Pure function of `frame`; colours from theme tokens only.
 */
import React, {useLayoutEffect, useMemo} from 'react';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {lightPosition, lookOf, rgba, useTheme} from '../tokens';
import {BarStack, Card, Coin, type HeroColors} from './meshes';
import {HeroCss} from './HeroCss';
import {orbitAt, selectRenderer, type HeroObject, type OrbitOpts} from './pure';

export interface Hero3DProps {
  object: HeroObject;
  frame: number;
  /** Orbit options for the slow camera move (see orbitAt). */
  orbit?: OrbitOpts;
  /** Bar data (barStack only). */
  values?: number[];
  /** Frame at which the object's intro starts (default 0). */
  start?: number;
  /** Real three.js when true and WebGL exists, otherwise the CSS Tilt3D version. Default true. */
  real3d?: boolean;
  /** Override WebGL detection (tests). */
  webgl?: boolean;
}
const DEFAULT_VALUES = [0.4, 0.65, 0.5, 0.85, 1];
const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

export const detectWebGL = (): boolean => {
  try {
    if (typeof document === 'undefined') return false;
    const cv = document.createElement('canvas');
    return !!(cv.getContext('webgl2') || cv.getContext('webgl'));
  } catch {
    return false;
  }
};

const Rig: React.FC<{pos: [number, number, number]}> = ({pos}) => {
  const camera = useThree((s) => s.camera);
  useLayoutEffect(() => {
    camera.position.set(pos[0], pos[1], pos[2]);
    camera.lookAt(0, 0.1, 0);
    camera.updateProjectionMatrix();
  }, [camera, pos]);
  return null;
};

const Env: React.FC = () => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const rt = pm.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = rt.texture;
    pm.dispose();
    return () => { scene.environment = null; rt.dispose(); };
  }, [gl, scene]);
  return null;
};

const ContactShadow: React.FC<{deep: string; w: number; d: number}> = ({deep, w, d}) => {
  const tex = useMemo(() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    const g = cv.getContext('2d')!;
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, rgba(deep, 0.85));
    grad.addColorStop(1, rgba(deep, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [deep]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.92, 0]}>
      <planeGeometry args={[w, d]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} />
    </mesh>
  );
};

export const Hero3D: React.FC<Hero3DProps> = ({object, frame, orbit, values = DEFAULT_VALUES, start = 0, real3d = true, webgl}) => {
  const theme = useTheme();
  const {width, height, fps} = theme.canvas;
  const pose = orbitAt(frame, fps, orbit);
  const gl = useMemo(() => webgl ?? detectWebGL(), [webgl]);
  if (selectRenderer({real3d, webgl: gl}) === 'css') return <HeroCss object={object} frame={frame} azimuthDeg={pose.azimuthDeg} values={values} start={start} />;
  const k = theme.colors;
  const c: HeroColors = {lift: k.background.lift, deep: k.background.deep, text: k.text.primary, accent: k.accent};
  const intro = ease((frame - start) / 24);
  const bob = object === 'barStack' ? 0 : 0.04 * Math.sin((2 * Math.PI * frame) / (fps * 4));
  const pos = pose.position;
  const look = theme.look ? lookOf(theme) : null;
  const keyPos = look ? lightPosition(look.lightDir, 7, 'key') : [3.5, 4.5, 5];
  const rimPos = look ? lightPosition(look.lightDir, 7, 'rim') : [-4.5, 2.2, -3.5];
  return (
    <ThreeCanvas width={width} height={height} dpr={1} camera={{fov: 32, near: 0.1, far: 60, position: pos}} gl={{antialias: true}}>
      <Rig pos={pos} />
      <Env />
      <ambientLight color={k.background.lift} intensity={0.5 * (look?.light.ambient ?? 1)} />
      <directionalLight color={k.text.primary} intensity={2.4 * (look?.light.key ?? 1)} position={keyPos as [number, number, number]} />
      <directionalLight color={k.accent} intensity={3.2 * (look?.light.rim ?? 1)} position={rimPos as [number, number, number]} />
      <ContactShadow deep={k.background.deep} w={object === 'barStack' ? 5 : 4.2} d={3.4} />
      <group scale={0.6 + 0.4 * intro} position={[0, bob + (object === 'barStack' ? 0 : 0.2), 0]}>
        {object === 'card' && <Card c={c} />}
        {object === 'coin' && <Coin c={c} />}
        {object === 'barStack' && <BarStack c={c} values={values} frame={frame} start={start} />}
      </group>
    </ThreeCanvas>
  );
};
