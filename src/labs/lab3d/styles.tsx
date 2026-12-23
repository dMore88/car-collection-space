import { Environment, Lightformer } from '@react-three/drei'
import { BACKGROUND } from './materials'
import type { RenderStyle } from './params'

/** Background + environment light for a style. Built from Lightformers: no network fetch. */
export function StyleScene({ style }: { style: RenderStyle }) {
  const intensity = style === 'clay' ? 0.6 : style === 'base' ? 0.8 : 1.2
  return (
    <>
      <color attach="background" args={[BACKGROUND[style]]} />
      <Environment resolution={256} environmentIntensity={intensity}>
        <Lightformer form="rect" intensity={3} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={1.5} position={[-6, 2, 2]} rotation-y={Math.PI / 2} scale={[8, 2, 1]} />
        <Lightformer form="rect" intensity={1.5} position={[6, 2, -2]} rotation-y={-Math.PI / 2} scale={[8, 2, 1]} />
        <Lightformer form="ring" intensity={2} position={[2, 3, 6]} scale={2} />
      </Environment>
    </>
  )
}
