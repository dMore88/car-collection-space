import { Line, useTexture } from '@react-three/drei'
import { useMemo } from 'react'
import { BufferGeometry, DoubleSide, Float32BufferAttribute, SRGBColorSpace } from 'three'
import type { BaseCoupe } from './base'
import { MID, PANEL_COLOR, PANELS, WHEEL } from './base'
import type { View } from './params'
import sideUrl from './blueprints/side.png'
import frontUrl from './blueprints/front.png'
import rearUrl from './blueprints/rear.png'
import topUrl from './blueprints/top.png'

const LINE = { soft: '#52525b', hard: '#111111', cut: '#dc2626' } as const
const WIDTH = { soft: 1, hard: 2.4, cut: 2 } as const

/** The base coupe's wireframe: flat color per panel, no light; cage lines on top; openings left open. */
export function BaseCoupeMesh({ car, seeThrough }: { car: BaseCoupe; seeThrough: boolean }) {
  const panels = useMemo(
    () =>
      PANELS.map((panel) => {
        const pos: number[] = []
        for (const f of car.faces) {
          if (f.panel !== panel) continue
          const [a, b, c, d] = f.quad.map((i) => car.points[i])
          pos.push(...a, ...b, ...c, ...a, ...c, ...d)
        }
        const g = new BufferGeometry()
        g.setAttribute('position', new Float32BufferAttribute(pos, 3))
        return { panel, g }
      }),
    [car],
  )
  const lines = useMemo(
    () => (Object.keys(car.lines) as (keyof BaseCoupe['lines'])[]).map((kind) => ({ kind, pts: car.lines[kind].flatMap(([a, b]) => [car.points[a], car.points[b]]) })),
    [car],
  )
  return (
    <group>
      {panels.map(({ panel, g }) => (
        <mesh key={panel} geometry={g} renderOrder={1}>
          <meshBasicMaterial
            color={PANEL_COLOR[panel]}
            side={DoubleSide}
            transparent={seeThrough}
            opacity={seeThrough ? 0.45 : 1}
            depthWrite={!seeThrough}
            polygonOffset
            polygonOffsetFactor={1}
            polygonOffsetUnits={1}
          />
        </mesh>
      ))}
      {lines.map(({ kind, pts }) => (
        <Line key={kind} points={pts} segments color={LINE[kind]} lineWidth={WIDTH[kind]} renderOrder={2} />
      ))}
      {car.wheels.map(([x, y, z]) => (
        <group key={`${x}:${z}`} position={[x, y, z]} rotation-x={Math.PI / 2}>
          <mesh>
            <cylinderGeometry args={[WHEEL.radius, WHEEL.radius, WHEEL.width, 32]} />
            <meshBasicMaterial color="#27272a" transparent={seeThrough} opacity={seeThrough ? 0.5 : 1} />
          </mesh>
          <mesh position-y={(Math.sign(z) * WHEEL.width) / 2 + Math.sign(z) * 0.002}>
            <cylinderGeometry args={[WHEEL.radius * 0.62, WHEEL.radius * 0.62, 0.002, 32]} />
            <meshBasicMaterial color="#a1a1aa" transparent={seeThrough} opacity={seeThrough ? 0.5 : 1} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

// Where each blueprint sits: the 2D page's own scale (129.4 px per meter at 1600 px wide),
// its crop on that page, and the page pixel of the nose and of the ground.
const K = 129.4 * 2 // the saved pictures have twice the page's pixels
const NOSE_PX = 2 * (506 - 480)
type Print = { url: string; w: number; h: number; ground: number }
const PRINTS: Record<Exclude<View, '3/4 front' | '3/4 rear'>, Print> = {
  side: { url: sideUrl, w: 1180, h: 400, ground: 2 * (433 - 240) },
  front: { url: frontUrl, w: 520, h: 400, ground: 2 * (433 - 240) },
  rear: { url: rearUrl, w: 520, h: 400, ground: 2 * (729.5 - 536) },
  top: { url: topUrl, w: 1180, h: 512, ground: 2 * (648.25 - 520) },
}

/** The 2D drawing of the current flat view, behind the car at its real size. */
export function Blueprint({ view }: { view: View }) {
  if (view === '3/4 front' || view === '3/4 rear') return null
  return <Print view={view} />
}

function Print({ view }: { view: Exclude<View, '3/4 front' | '3/4 rear'> }) {
  const p = PRINTS[view]
  const tex = useTexture(p.url, (t) => {
    t.colorSpace = SRGBColorSpace
  })
  const w = p.w / K
  const h = p.h / K
  // Picture center, from its left edge and its top edge, in meters.
  const cx = p.w / 2 / K
  const cy = p.h / 2 / K
  const below = p.ground / K - cy // picture center above the ground (side, front, rear), or off the center line (top)
  const mat = <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
  const plane = <planeGeometry args={[w, h]} />
  if (view === 'side') {
    // Seen from −z: the picture's left (the nose) at +X.
    const X = MID - (cx - NOSE_PX / K)
    return (
      <mesh position={[X, below, 1.4]} rotation-y={Math.PI} renderOrder={0}>
        {plane}
        {mat}
      </mesh>
    )
  }
  if (view === 'top') {
    const X = MID - (cx - NOSE_PX / K)
    return (
      <group rotation-y={Math.PI} position={[X, 0.003, below]}>
        <mesh rotation-x={-Math.PI / 2} renderOrder={0}>
          {plane}
          {mat}
        </mesh>
      </group>
    )
  }
  const s = view === 'front' ? 1 : -1
  return (
    <mesh position={[-s * 3, below, 0]} rotation-y={(s * Math.PI) / 2} renderOrder={0}>
      {plane}
      {mat}
    </mesh>
  )
}
