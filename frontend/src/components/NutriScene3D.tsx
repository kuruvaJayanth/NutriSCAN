import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Sparkles } from '@react-three/drei';
import * as THREE from 'three';

interface NutriScene3DProps {
  isAnalyzing?: boolean;
  accentMode?: 'default' | 'healthy' | 'warning';
}

const MoleculeLattice: React.FC<{ isAnalyzing: boolean; accentMode: string }> = ({
  isAnalyzing,
  accentMode,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const redRingRef = useRef<THREE.Mesh>(null);
  const blueRingRef = useRef<THREE.Mesh>(null);

  const coreColor = accentMode === 'healthy' ? '#57c1ff' : '#ff6363';

  const nodes = useMemo(
    () => [
      { pos: [0, 0, 0] as [number, number, number], size: 0.68, color: coreColor },
      { pos: [2.1, 1.0, -0.5] as [number, number, number], size: 0.34, color: '#57c1ff' },
      { pos: [-2.1, 0.8, 0.6] as [number, number, number], size: 0.36, color: '#ff6363' },
      { pos: [1.5, -1.5, 0.8] as [number, number, number], size: 0.3, color: '#57c1ff' },
      { pos: [-1.5, -1.3, -0.8] as [number, number, number], size: 0.28, color: '#ff6363' },
      { pos: [0.3, 2.2, 0.4] as [number, number, number], size: 0.22, color: '#57c1ff' },
    ],
    [coreColor]
  );

  useFrame((state, delta) => {
    const speed = isAnalyzing ? 1.15 : 0.18;
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * speed;
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        state.pointer.y * 0.16,
        0.03
      );
    }
    if (redRingRef.current) {
      redRingRef.current.rotation.z += delta * (isAnalyzing ? 1.5 : 0.26);
    }
    if (blueRingRef.current) {
      blueRingRef.current.rotation.x -= delta * (isAnalyzing ? 1.3 : 0.22);
    }
  });

  return (
    <Float speed={1.3} rotationIntensity={0.22} floatIntensity={0.45}>
      <group ref={groupRef} position={[3.0, 0.9, -3.2]}>
        {/* Raycast Red Orbital Ring */}
        <mesh ref={redRingRef} rotation={[Math.PI / 3, 0.2, 0]}>
          <torusGeometry args={[2.95, 0.013, 16, 120]} />
          <meshBasicMaterial color="#ff6363" transparent opacity={0.34} />
        </mesh>

        {/* Raycast Blue Orbital Ring */}
        <mesh ref={blueRingRef} rotation={[-Math.PI / 4, 0.5, 0]}>
          <torusGeometry args={[3.55, 0.01, 16, 120]} />
          <meshBasicMaterial color="#57c1ff" transparent opacity={0.26} />
        </mesh>

        {/* Red & Blue Molecular Nodes */}
        {nodes.map((node, idx) => (
          <group key={idx}>
            <mesh position={node.pos}>
              <icosahedronGeometry args={[node.size, 2]} />
              <meshPhysicalMaterial
                color={node.color}
                emissive={node.color}
                emissiveIntensity={0.42}
                roughness={0.2}
                metalness={0.85}
                wireframe={idx === 0}
              />
            </mesh>
            {idx > 0 && (
              <BondCylinder start={[0, 0, 0]} end={node.pos} color={node.color} />
            )}
          </group>
        ))}
      </group>
    </Float>
  );
};

const BondCylinder: React.FC<{
  start: [number, number, number];
  end: [number, number, number];
  color: string;
}> = ({ start, end, color }) => {
  const { position, quaternion, length } = useMemo(() => {
    const vStart = new THREE.Vector3(...start);
    const vEnd = new THREE.Vector3(...end);
    const mid = vStart.clone().add(vEnd).multiplyScalar(0.5);
    const dir = vEnd.clone().sub(vStart);
    const len = dir.length();
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.clone().normalize()
    );
    return { position: mid, quaternion: quat, length: len };
  }, [start, end]);

  return (
    <mesh position={position} quaternion={quaternion}>
      <cylinderGeometry args={[0.012, 0.012, length, 8]} />
      <meshBasicMaterial color={color} transparent opacity={0.24} />
    </mesh>
  );
};

export const NutriScene3D: React.FC<NutriScene3DProps> = ({
  isAnalyzing = false,
  accentMode = 'default',
}) => {
  return (
    <div className="fixed inset-0 z-0 pointer-events-none opacity-55">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 8], fov: 42 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.45} />
        <pointLight position={[6, 6, 6]} intensity={2.0} color="#ff6363" />
        <pointLight position={[-6, -4, 4]} intensity={1.8} color="#57c1ff" />
        <MoleculeLattice isAnalyzing={isAnalyzing} accentMode={accentMode} />
        <Sparkles
          count={24}
          scale={11}
          size={1.3}
          speed={0.2}
          opacity={0.3}
          color="#ff6363"
        />
        <Sparkles
          count={24}
          scale={11}
          size={1.3}
          speed={0.2}
          opacity={0.28}
          color="#57c1ff"
        />
      </Canvas>
    </div>
  );
};

export default NutriScene3D;