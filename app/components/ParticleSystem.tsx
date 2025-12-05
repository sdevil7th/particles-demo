"use client";

import { useRef, useMemo, useState } from "react";
import { useFrame, useThree, ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { slokas } from "../data/slokas";

// Shape types - Removed Heart and Fireworks, Updated Saturn
export type ShapeType = "sphere" | "flower" | "spiral";

interface ParticleSystemProps {
  count?: number;
  shape: ShapeType;
  tension: number;
  color: string;
  onParticleClick: (id: number) => void;
  rotationDelta: number;
  isHandPresent: boolean;
}

export default function ParticleSystem({
  count = 2000,
  shape,
  tension,
  color,
  onParticleClick,
  rotationDelta,
  isHandPresent
}: ParticleSystemProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const { camera } = useThree();
  const [hoveredId, setHoveredId] = useState<number | null>(null);

  // Dummy object for managing instance matrices
  const dummy = useMemo(() => new THREE.Object3D(), []);
  
  // Store initial random positions/velocities AND Chaos positions
  const particles = useMemo(() => {
    const data = [];
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos((Math.random() * 2) - 1);
      const r = Math.pow(Math.random(), 1/3) * 20; // Random point in sphere radius 20

      data.push({
        id: i,
        slokaId: slokas[i % slokas.length].id,
        phase: Math.random() * Math.PI * 2,
        speed: 0.5 + Math.random() * 0.5,
        r: Math.random(), 
        phi: Math.random() * Math.PI * 2,
        theta: Math.random() * Math.PI,
        isRing: Math.random() > 0.7,
        // Chaos Position (Random scatter)
        chaosX: r * Math.sin(phi) * Math.cos(theta),
        chaosY: r * Math.sin(phi) * Math.sin(theta),
        chaosZ: r * Math.cos(phi),
      });
    }
    return data;
  }, [count]);
  
  // Track rotation internally to accumulate deltas
  const currentRotationY = useRef(0);

  useFrame((state) => {
    if (!meshRef.current) return;
    const mesh = meshRef.current;

    // Time multiplier for idle vs active state
    const timeMultiplier = isHandPresent ? 1.0 : 0.05; 
    const time = state.clock.getElapsedTime();
    const effectiveTime = time * timeMultiplier;
    
    // Lerp Factor Calculation
    // Tension 0 (Closed) -> 0 (Shape)
    // Tension 1 (Open) -> 1 (Chaos)
    const chaosFactor = Math.pow(tension, 2); 

    // Apply Rotation from Hand Swipe
    if (Math.abs(rotationDelta) > 0.001 && isHandPresent) {
        currentRotationY.current -= rotationDelta;
    }
    mesh.rotation.y = currentRotationY.current;

    particles.forEach((particle, i) => {
      // 1. Calculate Target Shape Position (Ordered)
      let tx = 0, ty = 0, tz = 0;
      
      const t = effectiveTime;
      const baseSize = 1.0;

      if (shape === "sphere") {
        // Saturn Logic
        if (particle.isRing) {
             const ringRadius = (3 + particle.r * 4) * baseSize; 
             tx = ringRadius * Math.cos(particle.phi + t);
             tz = ringRadius * Math.sin(particle.phi + t);
             ty = (particle.r - 0.5) * 0.2 * baseSize; 
        } else {
             const radius = 2.5 * baseSize;
             tx = radius * Math.sin(particle.theta) * Math.cos(particle.phi);
             ty = radius * Math.sin(particle.theta) * Math.sin(particle.phi);
             tz = radius * Math.cos(particle.theta);
        }
        // Tilt
        const tilt = 0.4; 
        const y_t = ty * Math.cos(tilt) - tz * Math.sin(tilt);
        const z_t = ty * Math.sin(tilt) + tz * Math.cos(tilt);
        ty = y_t;
        tz = z_t;

      } else if (shape === "flower") {
         const angle = i * 137.5 * (Math.PI / 180);
         const radius = 0.3 * Math.sqrt(i) * baseSize;
         tx = radius * Math.cos(angle + t);
         ty = radius * Math.sin(angle + t);
         tz = Math.sin(radius * 0.5 - t * 5) * 2 * (baseSize * 0.5);

      } else if (shape === "spiral") {
        const angle = particle.phase + t + (particle.id * 0.01); 
        const radius = (particle.id * 0.005) * 10 * baseSize; 
        tx = radius * Math.cos(angle);
        ty = (particle.r - 0.5) * (baseSize * 2);
        tz = radius * Math.sin(angle);
      }

      // 2. Calculate Dynamic Chaos Position
      // Add noise to chaos to make it look alive
      const noiseFreq = 0.5;
      const noiseAmp = 2.0;
      const cx = particle.chaosX + Math.sin(t * noiseFreq + particle.id) * noiseAmp;
      const cy = particle.chaosY + Math.cos(t * noiseFreq + particle.id) * noiseAmp;
      const cz = particle.chaosZ + Math.sin(t * noiseFreq + particle.id * 0.5) * noiseAmp;

      // 3. Interpolate between Shape and Chaos
      const x = tx + (cx - tx) * chaosFactor;
      const y = ty + (cy - ty) * chaosFactor;
      const z = tz + (cz - tz) * chaosFactor;

      dummy.position.set(x, y, z);
      
      // Scale particle based on hover
      const scale = hoveredId === i ? 3.0 : 1.0;
      dummy.scale.set(scale, scale, scale);
      
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      
      mesh.setMatrixAt(i, dummy.matrix);
    });

    mesh.instanceMatrix.needsUpdate = true;
  });

  // Raycasting for Click/Hover
  const handleClick = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (e.instanceId !== undefined) {
      const slokaId = particles[e.instanceId].slokaId;
      onParticleClick(slokaId);
    }
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (e.instanceId !== undefined) {
        document.body.style.cursor = 'pointer';
        setHoveredId(e.instanceId);
    }
  }

  const handlePointerOut = () => {
    document.body.style.cursor = 'auto';
    setHoveredId(null);
  }

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, count]}
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      <sphereGeometry args={[0.05, 8, 8]} /> 
      <meshStandardMaterial 
        color={color} 
        emissive={color} 
        emissiveIntensity={2}
        toneMapped={false}
        roughness={0.1}
        metalness={0.8}
      />
    </instancedMesh>
  );
}
