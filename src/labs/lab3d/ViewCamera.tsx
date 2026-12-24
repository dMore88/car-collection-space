import { OrthographicCamera } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import type { View } from './params'

const TARGET_Y = 0.6
const FAR = 30

/**
 * Flat (orthographic) cameras for comparing with the 2D drawing. Side looks at
 * the car's left, front on the left of the screen, like the drawing. '3/4'
 * leaves the Stage's own perspective camera in charge.
 */
export function ViewCamera({ view, length, height }: { view: View; length: number; height: number }) {
  if (view === '3/4') return null
  return <FlatCamera key={view} view={view} length={length} height={height} />
}

function FlatCamera({ view, length, height }: { view: Exclude<View, '3/4'>; length: number; height: number }) {
  const size = useThree((s) => s.size)
  const get = useThree((s) => s.get)
  const span = view === 'side' ? length : length * 0.55
  const zoom = Math.min(size.width / (span * 1.25), size.height / (height * 2.2))
  const d = FAR / 2
  const position: [number, number, number] = view === 'side' ? [0, TARGET_Y, -d] : view === 'front' ? [d, TARGET_Y, 0] : [-d, TARGET_Y, 0]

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
    camera.up.set(0, 1, 0)
    camera.lookAt(0, TARGET_Y, 0)
    gl.render(scene, camera)
  }, 1)

  return <OrthographicCamera makeDefault position={position} zoom={zoom} near={0.1} far={FAR} />
}
