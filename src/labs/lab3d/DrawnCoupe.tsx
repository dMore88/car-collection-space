import { Line } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { CoupeViews, HalfPoint } from '../lab2d'
import type { DrawnCoupe as Loft, LoftPart } from './drawnCoupe'

const CLAY = new THREE.MeshStandardMaterial({ color: '#d8d2c8', roughness: 0.3, metalness: 0 })

function toGeometry(p: LoftPart) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(p.positions, 3))
  g.setIndex(p.index)
  g.computeVertexNormals()
  return g
}

/** The drawn coupe in neutral clay: lower body + cabin, no wheels yet. */
export function DrawnCoupeMesh({ loft }: { loft: Loft }) {
  const geo = useMemo(() => ({ body: toGeometry(loft.body), cabin: toGeometry(loft.cabin) }), [loft])
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo])
  return (
    <group>
      <mesh geometry={geo.body} material={CLAY} castShadow receiveShadow />
      <mesh geometry={geo.cabin} material={CLAY} castShadow receiveShadow />
    </group>
  )
}

const OVERLAY = { color: '#1d4ed8', lineWidth: 2, depthTest: false, renderOrder: 10 } as const
const mirror = (half: HalfPoint[]) => [...half, ...half.slice().reverse().map((p) => ({ z: -p.z, y: p.y }))]

/**
 * The 2D drawing placed in space just outside the car: side outline on the left,
 * front and rear outlines at the bumpers. Seen from the matching camera it sits
 * exactly on the silhouette; it draws over the car.
 */
export function DrawingOverlay({ views, loft }: { views: CoupeViews; loft: Loft }) {
  const { side, front, rear, hardpoints } = views
  const zSide = -(hardpoints.width / 2 + 0.05)
  const xFront = loft.toWorldX(0) + 0.05
  const xRear = loft.toWorldX(hardpoints.length) - 0.05
  const sidePts = side.full.outline.map((p) => [loft.toWorldX(p.x), p.y, zSide] as [number, number, number])
  return (
    <group>
      <Line points={[...sidePts, sidePts[0]]} {...OVERLAY} />
      <Line points={mirror(front.full).map((p) => [xFront, p.y, p.z] as [number, number, number])} {...OVERLAY} />
      <Line points={mirror(rear.full).map((p) => [xRear, p.y, p.z] as [number, number, number])} {...OVERLAY} color="#b45309" />
    </group>
  )
}
