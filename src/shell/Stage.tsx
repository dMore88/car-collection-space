import { Grid, OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import type { ReactNode } from 'react'

// Shared empty 3D stage: camera, orbit, ground. World units are real meters
// (see README); scale and wheel units come from src/core once it exists.
export function Stage({ children }: { children?: ReactNode }) {
  return (
    <Canvas shadows camera={{ position: [6, 3.5, 6], fov: 35, near: 0.05, far: 200 }}>
      <color attach="background" args={['#f5f5f5']} />
      <hemisphereLight args={['#ffffff', '#d4d4d4', 1.2]} />
      <directionalLight position={[5, 8, 4]} intensity={1.5} castShadow shadow-mapSize={[2048, 2048]} />

      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <shadowMaterial opacity={0.15} />
      </mesh>
      <Grid
        infiniteGrid
        cellSize={1}
        sectionSize={5}
        cellColor="#d4d4d4"
        sectionColor="#a3a3a3"
        fadeDistance={40}
        position={[0, 0.001, 0]}
      />

      {children}

      <OrbitControls makeDefault target={[0, 0.6, 0]} minDistance={1.5} maxDistance={30} maxPolarAngle={Math.PI / 2 - 0.02} />
    </Canvas>
  )
}
