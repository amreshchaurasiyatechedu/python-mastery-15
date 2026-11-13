import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";

type SceneVariant = "hero" | "progress" | "celebration";

function FloatingTiles() {
  const group = useRef<Group>(null);
  useFrame((_, delta) => {
    if (group.current) {
      group.current.rotation.y += delta * 0.11;
      group.current.rotation.x = Math.sin(Date.now() * 0.00025) * 0.035;
    }
  });
  return (
    <group ref={group}>
      <mesh position={[-1.15, 0.45, 0]} rotation={[0.2, 0.3, -0.12]}>
        <boxGeometry args={[0.95, 0.75, 0.16]} />
        <meshStandardMaterial color="#8f73ee" metalness={0.28} roughness={0.42} />
      </mesh>
      <mesh position={[0.1, -0.35, 0.25]} rotation={[-0.1, -0.2, 0.1]}>
        <boxGeometry args={[1.15, 0.82, 0.18]} />
        <meshStandardMaterial color="#328ab5" metalness={0.3} roughness={0.4} />
      </mesh>
      <mesh position={[1.2, 0.48, -0.2]} rotation={[0.15, 0.45, 0.12]}>
        <boxGeometry args={[0.62, 0.62, 0.15]} />
        <meshStandardMaterial color="#54c5a5" metalness={0.22} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.6, -0.65]} rotation={[0.8, 0, 0]}>
        <torusGeometry args={[1.62, 0.012, 5, 80]} />
        <meshBasicMaterial color="#b2a1ff" transparent opacity={0.5} />
      </mesh>
    </group>
  );
}

function ProgressPath({ progress }: { progress: number }) {
  const group = useRef<Group>(null);
  const fill = Math.max(0, Math.min(1, progress / 100));
  useFrame((_, delta) => {
    if (group.current) group.current.rotation.y += delta * 0.08;
  });
  return (
    <group ref={group} rotation={[0.28, 0, -0.18]}>
      <mesh rotation={[0, 0, 0]}>
        <torusGeometry args={[1.12, 0.12, 10, 64]} />
        <meshStandardMaterial color="#25334d" roughness={0.58} metalness={0.15} />
      </mesh>
      {Array.from({ length: 10 }, (_, index) => {
        const angle = -Math.PI / 2 + (index / 10) * Math.PI * 2;
        const earned = index / 10 < fill;
        return (
          <mesh key={index} position={[Math.cos(angle) * 1.12, Math.sin(angle) * 1.12, 0.08]}>
            <sphereGeometry args={[0.11, 12, 12]} />
            <meshStandardMaterial color={earned ? "#67d2b2" : "#6f7a94"} emissive={earned ? "#226c5b" : "#000000"} />
          </mesh>
        );
      })}
      <mesh position={[0, 0, 0.12]}>
        <icosahedronGeometry args={[0.35, 0]} />
        <meshStandardMaterial color="#9479f1" metalness={0.35} roughness={0.35} />
      </mesh>
    </group>
  );
}

function AchievementEmblem() {
  const group = useRef<Group>(null);
  useFrame((_, delta) => {
    if (group.current) group.current.rotation.y += delta * 0.32;
  });
  return (
    <group ref={group}>
      <mesh rotation={[0.18, 0, 0]}>
        <icosahedronGeometry args={[0.92, 0]} />
        <meshStandardMaterial color="#a68bff" metalness={0.48} roughness={0.3} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.23, 0.04, 8, 48]} />
        <meshStandardMaterial color="#67d2b2" metalness={0.3} roughness={0.38} />
      </mesh>
    </group>
  );
}

export default function SceneCanvas({
  variant,
  progress,
  active,
}: {
  variant: SceneVariant;
  progress: number;
  active: boolean;
}) {
  return (
    <Canvas
      className="scene-canvas"
      aria-hidden="true"
      camera={{ position: [0, 0, 5.2], fov: 38 }}
      dpr={[1, 1.25]}
      frameloop={active ? "always" : "never"}
      gl={{ alpha: true, antialias: false, powerPreference: "low-power" }}
    >
      <ambientLight intensity={1.5} />
      <directionalLight position={[2, 3, 5]} intensity={2.2} />
      {variant === "hero" && <FloatingTiles />}
      {variant === "progress" && <ProgressPath progress={progress} />}
      {variant === "celebration" && <AchievementEmblem />}
    </Canvas>
  );
}
