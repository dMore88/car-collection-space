import { OrthographicCamera } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import type { View } from './params'

const TARGET_Y = 0.6
const FAR = 30
type Flat = Exclude<View, '3/4 front' | '3/4 rear'>
type V3 = [number, number, number]

/**
 * '3/4 front' and '3/4 rear' move the Stage's own perspective camera. The flat
 * views are orthographic, to compare with the 2D drawing: front on the left in
 * the side and top views, like the drawing.
 */
export function ViewCamera({ view, length, height }: { view: View; length: number; height: number }) {
  if (view === '3/4 front' || view === '3/4 rear') return <ThreeQuarter key={view} rear={view === '3/4 rear'} />
  return <FlatCamera key={view} view={view} length={length} height={height} />
}

function ThreeQuarter({ rear }: { rear: boolean }) {
  const get = useThree((s) => s.get)
  useEffect(() => {
    const { camera, controls } = get()
    camera.position.set(rear ? -4.4 : 4.4, 1.55, 3.7)
    const c = controls as unknown as { target: { set: (x: number, y: number, z: number) => void }; update: () => void } | null
    c?.target.set(0, 0.5, 0)
    c?.update()
  }, [get, rear])
  return null
}

function FlatCamera({ view, length, height }: { view: Flat; length: number; height: number }) {
  const size = useThree((s) => s.size)
  const get = useThree((s) => s.get)
  const span = view === 'side' || view === 'top' ? length : length * 0.55
  const tall = view === 'top' ? length * 0.5 : height
  const zoom = Math.min(size.width / (span * 1.25), size.height / (tall * 2.2))
  const d = FAR / 2
  const place: Record<Flat, { position: V3; up: V3; target: V3 }> = {
    side: { position: [0, TARGET_Y, -d], up: [0, 1, 0], target: [0, TARGET_Y, 0] },
    front: { position: [d, TARGET_Y, 0], up: [0, 1, 0], target: [0, TARGET_Y, 0] },
    rear: { position: [-d, TARGET_Y, 0], up: [0, 1, 0], target: [0, TARGET_Y, 0] },
    top: { position: [0, d, 0], up: [0, 0, 1], target: [0, 0, 0] },
  }
  const { position, up, target } = place[view]

  // The Stage's orbit keeps the camera a little above the horizon, which skews a
  // flat view. Turn it off here and pin the camera right before each render.
  useEffect(() => {
    const c = get().controls as unknown as { enabled: boolean } | null
    if (!c) return
    c.enabled = false
    return () => {
      c.enabled = true
    }
  }, [get])
  useFrame(({ gl, scene, camera }) => {
    camera.position.set(...position)
    camera.up.set(...up)
    camera.lookAt(...target)
    gl.render(scene, camera)
  }, 1)

  return <OrthographicCamera makeDefault position={position} zoom={zoom} near={0.1} far={FAR} />
}
