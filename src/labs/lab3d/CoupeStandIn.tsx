import { useMemo } from 'react'
import type { StyleMaterials } from './materials'
import type { Params } from './params'
import type { V } from './coupeGeometry'
import { coupeProfiles, extrude, BODY_BEVEL, CABIN_BEVEL } from './coupeGeometry'

// Stand-in coupe mesh: body + glass cabin + painted roof + 4 wheels.
export function CoupeStandIn({ p, m }: { p: Params; m: StyleMaterials }) {
  const geo = useMemo(() => {
    const { body, cabin, roofPanel } = coupeProfiles(p)
    const cabinW = p.width * 0.8
    return {
      body: extrude(body, p.width, BODY_BEVEL),
      cabin: extrude(cabin, cabinW, CABIN_BEVEL),
      roof: extrude(roofPanel, cabinW - CABIN_BEVEL * 1.2, 0.012),
    }
  }, [p])

  const r = p.wheelDiameter / 2
  const tireW = p.wheelDiameter * 0.33
  // Tire face sits 1 cm inside the body side, so the arches frame it.
  const track = Math.max(p.width - tireW - 0.02, 0.2)
  const wheels: V[] = [
    [p.wheelbase / 2, track / 2],
    [p.wheelbase / 2, -track / 2],
    [-p.wheelbase / 2, track / 2],
    [-p.wheelbase / 2, -track / 2],
  ]

  return (
    <group>
      <mesh geometry={geo.body} material={m.paint} castShadow receiveShadow />
      <mesh geometry={geo.cabin} material={m.glass} castShadow />
      <mesh geometry={geo.roof} material={m.paint} castShadow />
      {wheels.map(([x, z]) => (
        <group key={`${x}:${z}`} position={[x, r, z]} rotation-x={Math.PI / 2}>
          <mesh material={m.tire} castShadow>
            <cylinderGeometry args={[r, r, tireW, 48]} />
          </mesh>
          <mesh material={m.rim} position-y={z > 0 ? 0.004 : -0.004}>
            <cylinderGeometry args={[r * 0.64, r * 0.64, tireW, 32]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
