import { Environment, Lightformer } from '@react-three/drei'
import { BACKGROUND } from './materials'
import type { RenderStyle } from './params'

/**
 * The bare shape's light: a darker room with long strip lights, so the highlights run
 * along the panels and break at every crease, as in a design studio.
 */
export function StudioScene() {
  return (
    <>
      <color attach="background" args={['#cfccc6']} />
      <Environment resolution={512} environmentIntensity={1}>
        <color attach="background" args={['#3a3a3c']} />
        {[-1.6, -0.5, 0.6].map((z) => (
          <Lightformer key={z} form="rect" intensity={4} position={[0, 5, z]} rotation-x={Math.PI / 2} scale={[12, 0.35, 1]} />
        ))}
        <Lightformer form="rect" intensity={2.5} position={[0, 1.6, 6]} scale={[14, 0.3, 1]} />
        <Lightformer form="rect" intensity={1.5} position={[0, 0.6, -6]} rotation-y={Math.PI} scale={[14, 0.25, 1]} />
        <Lightformer form="rect" intensity={2} position={[7, 2.5, 0]} rotation-y={-Math.PI / 2} scale={[6, 0.4, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[-7, 2, 0]} rotation-y={Math.PI / 2} scale={[6, 0.4, 1]} />
      </Environment>
    </>
  )
}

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
