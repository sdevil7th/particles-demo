"use client";

import { useState, Suspense, useCallback, useEffect } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Stars } from "@react-three/drei";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import * as THREE from "three";
import HandController from "./components/HandController";
import ParticleSystem, { ShapeType } from "./components/ParticleSystem";
import UIOverlay from "./components/UIOverlay";
import { slokas } from "./data/slokas";

// Camera Rig to handle Zoom smoothly
function CameraRig({
  zoomLevel,
  isHandPresent,
}: {
  zoomLevel: number;
  isHandPresent: boolean;
}) {
  const { camera } = useThree();

  useFrame((state, delta) => {
    // Target Z based on zoom level
    // Zoom 0 (Far) -> 40
    // Zoom 1 (Close) -> 10
    const targetZ = 40 - zoomLevel * 30;

    // Smoothly interpolate camera position
    if (isHandPresent) {
      const currentZ = camera.position.z;
      const newZ = THREE.MathUtils.lerp(currentZ, targetZ, delta * 2);
      camera.position.setZ(newZ);
    }
  });
  return null;
}

export default function Home() {
  const [tension, setTension] = useState(0.5);
  const [shape, setShape] = useState<ShapeType>("sphere"); // Default Saturn
  const [color, setColor] = useState("#FFFFE0"); // Default Star Yellow
  const [activeSlokaId, setActiveSlokaId] = useState<number | null>(null);

  // New State for Gestures
  const [rotationDelta, setRotationDelta] = useState(0);
  const [zoomLevel, setZoomLevel] = useState(0.5); // 0 to 1
  const [isHandPresent, setIsHandPresent] = useState(false);
  const [isPointing, setIsPointing] = useState(false);

  // Handle "Click" triggered by Hand (close proximity or Index Finger)
  const handleTriggerClick = useCallback(() => {
    if (!activeSlokaId) {
      const randomId = Math.floor(Math.random() * slokas.length) + 1;
      setActiveSlokaId(randomId);
    }
  }, [activeSlokaId]);

  // Auto-close modal if hand moves away or scatters (tension > 0.5)
  // BUT only if we are NOT pointing (because pointing can look like 'scatter' to tension logic sometimes)
  useEffect(() => {
    let timeout: NodeJS.Timeout;

    if (activeSlokaId && isHandPresent && !isPointing) {
      // If hand moves away (Zoom < 0.8) OR hand opens (Scatter/Chaos Mode > 0.5)
      if (zoomLevel < 0.8 || tension > 0.5) {
        // Debounce slightly to prevent accidental closes - REDUCED to 50ms for responsiveness
        timeout = setTimeout(() => {
          setActiveSlokaId(null);
        }, 50);
      }
    }

    return () => clearTimeout(timeout);
  }, [zoomLevel, tension, activeSlokaId, isHandPresent, isPointing]);

  return (
    <main className="w-full h-screen bg-black relative">
      {/* Vision Layer */}
      <HandController
        onTensionChange={setTension}
        onRotationChange={setRotationDelta}
        onZoomChange={setZoomLevel}
        onTriggerClick={handleTriggerClick}
        onIndexFingerOnly={handleTriggerClick}
        isHandPresent={setIsHandPresent}
        onGestureChange={setIsPointing}
      />

      {/* UI Layer */}
      <UIOverlay
        currentShape={shape}
        onShapeChange={setShape}
        currentColor={color}
        onColorChange={setColor}
        activeSlokaId={activeSlokaId}
        onCloseModal={() => setActiveSlokaId(null)}
      />

      {/* 3D Layer */}
      <Canvas
        camera={{ position: [0, 0, 20], fov: 45 }}
        gl={{ antialias: false }}
        dpr={[1, 2]}
      >
        <color attach="background" args={["#000000"]} />

        {/* Lighting */}
        <ambientLight intensity={0.5} />
        <pointLight position={[10, 10, 10]} intensity={1} />
        <pointLight position={[-10, -10, -10]} intensity={0.5} color="blue" />

        {/* Environment */}
        <Stars
          radius={100}
          depth={50}
          count={5000}
          factor={4}
          saturation={0}
          fade
          speed={1}
        />

        {/* Camera Rig */}
        <CameraRig zoomLevel={zoomLevel} isHandPresent={isHandPresent} />

        {/* Content */}
        <Suspense fallback={null}>
          <ParticleSystem
            shape={shape}
            tension={tension}
            color={color}
            onParticleClick={setActiveSlokaId}
            rotationDelta={rotationDelta}
            isHandPresent={isHandPresent}
          />
        </Suspense>

        {/* Post Processing for Glow */}
        <EffectComposer>
          <Bloom
            luminanceThreshold={0.2}
            mipmapBlur
            intensity={0.8}
            radius={0.4}
          />
        </EffectComposer>

        {/* OrbitControls - Disabled when hand is present to avoid fighting */}
        <OrbitControls
          enableZoom={!isHandPresent}
          enablePan={!isHandPresent}
          enableRotate={!isHandPresent}
          autoRotate={
            !activeSlokaId && !isHandPresent && Math.abs(rotationDelta) < 0.001
          }
          autoRotateSpeed={0.5}
          minDistance={5}
          maxDistance={50}
        />
      </Canvas>
    </main>
  );
}
