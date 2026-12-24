import { Line } from '@react-three/drei'
import { Stage } from '../../shell/Stage'
import { CoupeStandIn } from './CoupeStandIn'
import { carFitsBox } from './limits'
import { BOX_MAX_M } from '../../core'
import { Panel } from './Panel'
import { useLab } from './params'
import { useStyleMaterials } from './materials'
import { StyleScene } from './styles'

// 3D Lab: free sliders on the stand-in coupe, render style tests, limits.json export.
export function Lab3DPage() {
  return (
    <div className="flex h-full">
      <div className="relative min-w-0 flex-1">
        <Stage>
          <LabScene />
        </Stage>
      </div>
      <Panel />
    </div>
  )
}

function LabScene() {
  const { params, style, paint, showBox } = useLab()
  const materials = useStyleMaterials(style, paint)
  const fits = carFitsBox(params)
  return (
    <>
      <StyleScene style={style} />
      <CoupeStandIn p={params} m={materials} />
      {showBox && <BoxFootprint cx={(params.frontOverhang - params.rearOverhang) / 2} ok={fits.length && fits.width} />}
    </>
  )
}

/** The 8 × 5 cm box at 1:64, drawn on the ground in real meters around the car. */
function BoxFootprint({ cx, ok }: { cx: number; ok: boolean }) {
  const x = BOX_MAX_M.length / 2
  const z = BOX_MAX_M.width / 2
  return (
    <Line
      points={[
        [cx - x, 0.005, -z],
        [cx + x, 0.005, -z],
        [cx + x, 0.005, z],
        [cx - x, 0.005, z],
        [cx - x, 0.005, -z],
      ]}
      color={ok ? '#3f7d4e' : '#c0392b'}
      lineWidth={1.5}
      dashed
      dashSize={0.15}
      gapSize={0.1}
    />
  )
}
