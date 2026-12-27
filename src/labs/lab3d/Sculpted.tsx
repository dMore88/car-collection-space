import { Line } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { CoupeViews, HalfPoint, TopPoint } from '../lab2d'
import { MATERIALS, type Material, type Sculpt } from './sculpt'

// Glass, details and the pillar lie 2 mm off the skin; the offsets keep them on top.
const lifted = (factor: number) => ({ polygonOffset: true, polygonOffsetFactor: factor, polygonOffsetUnits: factor })
const LOOK: Record<Material, THREE.Material> = {
  clay: new THREE.MeshStandardMaterial({ color: '#d8d2c8', roughness: 0.32, metalness: 0 }),
  glass: new THREE.MeshStandardMaterial({ color: '#3b4048', roughness: 0.12, metalness: 0.1, ...lifted(-2) }),
  dark: new THREE.MeshStandardMaterial({ color: '#1c1c1e', roughness: 0.9, side: THREE.DoubleSide }),
  trim: new THREE.MeshStandardMaterial({ color: '#8f897f', roughness: 0.4, ...lifted(-2) }),
  frame: new THREE.MeshStandardMaterial({ color: '#d8d2c8', roughness: 0.32, ...lifted(-4) }),
}
/** The bare shape's clay: dark and glossy, so the strip lights draw the panels and break at the creases. */
const STUDIO_CLAY = new THREE.MeshPhysicalMaterial({ color: '#6d6a66', roughness: 0.35, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.4 })
const TIRE = new THREE.MeshStandardMaterial({ color: '#222326', roughness: 0.85 })

/** The coupe in clay: glass dark grey, wheel wells black, plain dark wheels. */
export function SculptMesh({ sculpt, studio = false }: { sculpt: Sculpt; studio?: boolean }) {
  const geo = useMemo(() => {
    const { positions, normals, index, groups } = sculpt.mesh
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
    g.setIndex(new THREE.BufferAttribute(index, 1))
    for (const { start, count, material } of groups) g.addGroup(start, count, MATERIALS.indexOf(material))
    return g
  }, [sculpt])
  useEffect(() => () => geo.dispose(), [geo])
  const materials = useMemo(() => MATERIALS.map((m) => (studio && m === 'clay' ? STUDIO_CLAY : LOOK[m])), [studio])
  return (
    <group>
      <mesh geometry={geo} material={materials} castShadow receiveShadow />
      {sculpt.wheels.map((w, i) => (
        <mesh key={i} position={[w.x, w.y, w.z]} rotation-x={Math.PI / 2} material={TIRE} castShadow>
          <cylinderGeometry args={[w.radius, w.radius, w.width, 48]} />
        </mesh>
      ))}
    </group>
  )
}

const OVERLAY = { color: '#1d4ed8', lineWidth: 2, depthTest: false, renderOrder: 10 } as const
const mirror = (half: HalfPoint[]) => [...half, ...half.slice().reverse().map((p) => ({ z: -p.z, y: p.y }))]
const mirrorTop = (half: TopPoint[]) => [...half, ...half.slice().reverse().map((p) => ({ x: p.x, z: -p.z }))]

/**
 * The 2D drawing just outside the car: side on the left, front and rear at the
 * bumpers, top above the roof. Seen from the matching flat camera it lies on the
 * silhouette; it draws over the car.
 */
export function SculptOverlay({ views, sculpt }: { views: CoupeViews; sculpt: Sculpt }) {
  const { side, front, rear, hardpoints } = views
  const X = sculpt.toWorldX
  const zSide = -(hardpoints.width / 2 + 0.05)
  const [xFront, xRear] = [X(0) + 0.05, X(hardpoints.length) - 0.05]
  const yTop = hardpoints.height + 0.05
  const sidePts = side.full.outline.map((p) => [X(p.x), p.y, zSide] as [number, number, number])
  return (
    <group>
      <Line points={[...sidePts, sidePts[0]]} {...OVERLAY} />
      <Line points={mirror(front.full).map((p) => [xFront, p.y, p.z] as [number, number, number])} {...OVERLAY} />
      <Line points={mirror(rear.full).map((p) => [xRear, p.y, p.z] as [number, number, number])} {...OVERLAY} color="#b45309" />
      <Line points={mirrorTop(sculpt.top.body).map((p) => [X(p.x), yTop, p.z] as [number, number, number])} {...OVERLAY} />
    </group>
  )
}

const PANEL_SOFT = new THREE.LineBasicMaterial({ color: '#2563eb' })
const PANEL_HARD = new THREE.LineBasicMaterial({ color: '#ea580c' })

/** The bare shape's panels: its cage lines on the clay, hard creases in orange, soft lines in blue. */
export function SculptPanels({ sculpt }: { sculpt: Sculpt }) {
  const geos = useMemo(
    () =>
      [sculpt.panels?.soft, sculpt.panels?.hard].map((seg) => {
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.BufferAttribute(seg ?? new Float32Array(), 3))
        return g
      }),
    [sculpt],
  )
  useEffect(() => () => geos.forEach((g) => g.dispose()), [geos])
  return (
    <group>
      <lineSegments geometry={geos[0]} material={PANEL_SOFT} />
      <lineSegments geometry={geos[1]} material={PANEL_HARD} />
    </group>
  )
}
