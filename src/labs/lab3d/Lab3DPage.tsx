import { Line } from '@react-three/drei'
import { Suspense } from 'react'
import { Stage } from '../../shell/Stage'
import { CoupeStandIn } from './CoupeStandIn'
import { carFitsBox } from './limits'
import { BOX_MAX_M, fitsBox } from '../../core'
import { BaseCoupeMesh, Blueprint } from './BaseCoupe'
import { baseCoupe, SIZE } from './base'
import { SculptMesh, SculptOverlay, SculptPanels } from './Sculpted'
import { defaultSculpt, defaultShape } from './sculptDefault'
import { ViewCamera } from './ViewCamera'
import { Panel } from './Panel'
import { useLab } from './params'
import { useStyleMaterials } from './materials'
import { StudioScene, StyleScene } from './styles'

// 3D Lab: the base coupe's wireframe over the 2D drawings (default), the 2D Lab's coupe as a bare creased shape (default) or sculpted in clay with
// glass and details, or the stand-in with free sliders, render style tests and limits.json export.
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
  const { model, view, overlay, panels, params, style, paint, showBox, blueprint, seeThrough } = useLab()
  const materials = useStyleMaterials(style, paint)
  const fits = carFitsBox(params)
  if (model === 'base') {
    // Wireframe: flat colors, no light, so only the lines show the form.
    return (
      <>
        <color attach="background" args={['#ffffff']} />
        <ViewCamera view={view} length={SIZE.length} height={SIZE.height} />
        {blueprint && (
          <Suspense fallback={null}>
            <Blueprint view={view} />
          </Suspense>
        )}
        <BaseCoupeMesh car={baseCoupe()} seeThrough={seeThrough} />
        {showBox && <BoxFootprint cx={0} ok={fitsBox(SIZE.length, SIZE.width)} />}
      </>
    )
  }
  if (model !== 'standin') {
    // Shape only: neutral clay, whatever style is picked for the stand-in.
    const { views, sculpt } = model === 'shape' ? defaultShape() : defaultSculpt()
    const { length, width, height } = views.hardpoints
    return (
      <>
        {model === 'shape' ? <StudioScene /> : <StyleScene style="clay" />}
        <ViewCamera view={view} length={length} height={height} />
        <SculptMesh sculpt={sculpt} studio={model === 'shape'} />
        {overlay && <SculptOverlay views={views} sculpt={sculpt} />}
        {panels && model === 'shape' && <SculptPanels sculpt={sculpt} />}
        {showBox && <BoxFootprint cx={sculpt.toWorldX(length / 2)} ok={fitsBox(length, width)} />}
      </>
    )
  }
  return (
    <>
      <StyleScene style={style} />
      <ViewCamera view={view} length={params.frontOverhang + params.wheelbase + params.rearOverhang} height={params.roofHeight} />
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
