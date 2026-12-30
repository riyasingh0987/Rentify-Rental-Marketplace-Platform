"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import type { Group } from "three";

function OrbitingForms({ reduceMotion }: { reduceMotion: boolean }) {
  const group = useRef<Group>(null);
  const elapsed = useRef(0);

  useFrame((_, delta) => {
    if (!group.current || reduceMotion) return;
    elapsed.current += delta;
    group.current.rotation.y += delta * 0.13;
    group.current.rotation.x = Math.sin(elapsed.current * 0.25) * 0.08;
    group.current.position.y = Math.sin(elapsed.current * 0.55) * 0.055;
  });

  return (
    <group ref={group} rotation={[0.38, -0.5, -0.28]}>
      <mesh>
        <torusGeometry args={[1.18, 0.012, 12, 180]} />
        <meshStandardMaterial color="#d7f358" roughness={0.38} metalness={0.58} />
      </mesh>
      <mesh rotation={[0.82, 0.32, 0.1]}>
        <torusGeometry args={[0.94, 0.008, 10, 160]} />
        <meshStandardMaterial color="#f4f1dc" roughness={0.3} metalness={0.55} />
      </mesh>
      <mesh position={[0.28, 0.12, 0.04]}>
        <icosahedronGeometry args={[0.25, 2]} />
        <meshPhysicalMaterial
          color="#d7f358"
          roughness={0.18}
          metalness={0.35}
          clearcoat={1}
          clearcoatRoughness={0.15}
        />
      </mesh>
      <mesh position={[-0.92, 0.45, 0.2]} rotation={[0.3, 0.2, 0.4]}>
        <octahedronGeometry args={[0.09, 0]} />
        <meshStandardMaterial color="#f6f3e7" metalness={0.65} roughness={0.25} />
      </mesh>
      <mesh position={[0.88, -0.56, -0.12]}>
        <sphereGeometry args={[0.07, 24, 24]} />
        <meshStandardMaterial color="#d7f358" emissive="#718b31" emissiveIntensity={0.3} />
      </mesh>
    </group>
  );
}

export default function HeroScene() {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReduceMotion(preference.matches);
    updatePreference();
    preference.addEventListener("change", updatePreference);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);

  return (
    <Canvas
      camera={{ position: [0, 0, 4.5], fov: 42 }}
      dpr={[1, 1.35]}
      frameloop={reduceMotion ? "demand" : "always"}
      gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
      aria-hidden="true"
    >
      <ambientLight intensity={1.3} />
      <directionalLight position={[3, 4, 5]} intensity={2.2} />
      <pointLight position={[-3, -2, 2]} intensity={1.1} color="#d7f358" />
      <OrbitingForms reduceMotion={reduceMotion} />
    </Canvas>
  );
}
