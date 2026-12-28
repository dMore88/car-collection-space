// The map of the coupe: every point, line and panel of its default shape, in pixels.
// It comes from the approved drawing. Where two of its views disagreed, the side view won.

import type { CarMap, Line, Opening, Panel, View, Wheel, XYZ } from './map'

const WHEELS = {
  front: { x: 120, y: 50, radius: 50, inner: 93.5, outer: 130.65 },
  rear: { x: 520, y: 50, radius: 50, inner: 93.5, outer: 130.65 },
} as const
const ARCH = { radius: 56.35, lip: 4.8, inner: 87.2 } as const

/** A point on the edge of a wheel arch: how high, on which side of the wheel, and how far out. */
const onArch = (wheel: Wheel, side: -1 | 0 | 1, y: number, z: number): XYZ => [WHEELS[wheel].x + side * Math.sqrt(ARCH.radius ** 2 - (y - WHEELS[wheel].y) ** 2), y, z]

const POINTS = {
  // Center line, from the front chin over the car to the rear one.
  frontChin: [11.3, 27, 0], noseLow: [2.3, 61, 0], frontBumper: [0, 80.6, 0], noseTop: [9.7, 95, 0], hoodFront: [38.1, 111.3, 0], hoodMiddle: [120, 131.6, 0], cowl: [215.4, 143.5, 0],
  windshieldMiddle: [262, 171.7, 0], roofStart: [308.1, 192, 0], roofTop: [367, 200, 0], roofRear: [406.6, 197.3, 0], roofEnd: [446.2, 190.4, 0], rearWindowHigh: [504.4, 176.6, 0], rearWindowLow: [562.6, 160.9, 0], rearWindowEnd: [620.8, 152.5, 0], trunkMiddle: [629.9, 152.2, 0],
  tailTop: [639, 152.1, 0], tailCut: [636.2, 135.6, 0], rearBumper: [660, 107, 0], bumperLineCenter: [657.4, 77.7, 0], tailLow: [655.3, 61.5, 0], rearChin: [643.8, 27, 0],
  // Hood, windshield and roof.
  hoodCorner: [25, 98, 62], hoodSide: [48, 111.6, 66.5], hoodSideMiddle: [120, 129.6, 74.5], windshieldBase: [220.3, 143.9, 55], windshieldFoot: [225.8, 144.4, 79],
  windshieldLowSide: [245.5, 156.8, 71.5], windshieldSide: [269.6, 170.4, 64.5], windshieldHighSide: [293.3, 181.7, 59.5], windshieldTop: [318.1, 189.8, 56], windshieldHeader: [311.2, 191.3, 33], roofSideFront: [340.5, 193.5, 55.7], roofSide: [367.1, 195.3, 55.5], roofSideMiddle: [392.5, 194.3, 55.5], roofSideRear: [419.2, 190.6, 55],
  rearWindowTop: [464.9, 181.6, 55], rearWindowHeader: [452, 187.7, 31], rearWindowSide: [524.7, 165.9, 65.5], rearWindowFoot: [582.3, 152.9, 77], rearWindowBase: [609.5, 152.9, 42],
  // Side windows, and the line under them.
  windowFront: [240.7, 145.2, 91], windowFrontLow: [255.1, 154.1, 83.7], windowFrontHigh: [277.4, 166.1, 76.4], windowFrontTop: [298.5, 175.9, 71.5], windowRise: [319.7, 182.6, 68.2], windowTop: [356.7, 187.8, 65.4],
  pillarTop: [382.8, 188.0, 65.3], windowRear: [425.4, 182.3, 65.3], windowRearLow: [477.5, 170.4, 66.5], windowTip: [494.1, 165.5, 69.5], windowEnd: [480.7, 151.5, 89.6],
  beltMiddle: [305, 146.9, 94.8], pillarFoot: [397.9, 149.3, 92.5], cabinRear: [581, 148.8, 84.2],
  // Shoulder, from the nose to the tail.
  noseCorner: [33, 98, 93], shoulderNose: [57.5, 113, 116.3], shoulderFront: [120, 123, 122], shoulderBehindFront: [170, 126.5, 120], shoulderDoorFront: [236.9, 128.8, 114.5], shoulderMiddle: [309.5, 129.4, 109.6],
  shoulderDoorRear: [410.3, 129.9, 114], shoulderBeforeRear: [470, 130.4, 119], shoulderRear: [520, 130.2, 120], shoulderBehindRear: [570, 130, 118], tailCorner: [623, 131, 102],
  // Body edge: the widest line.
  noseEdge: [11.7, 80.8, 74.4], frontCorner: [31.1, 81, 100.2], edgeNoseSide: [51, 82, 120.5], edgeFrontArch: onArch('front', -1, 83, 132), edgeBehindFront: onArch('front', 1, 86, 135), edgeDoorFront: [233.4, 87, 126.2], edgeMiddle: [296.5, 87, 116.5],
  edgeDoorRear: [421, 86.8, 131.3], edgeRearArch: onArch('rear', -1, 86.5, 135), edgeBehindRear: onArch('rear', 1, 88, 133.6), rearCorner: [630, 93, 115], tailEdge: [651.5, 103, 72.5],
  // Lower body.
  lowNose: [14, 58.5, 73], lowFrontCorner: [32, 56, 97], lowFrontArch: onArch('front', -1, 55, 128.5), lowBehindFront: onArch('front', 1, 53.2, 133.5), lowDoorFront: [234.9, 53.2, 123.8], lowMiddle: [305, 53.2, 115.2],
  lowDoorRear: [402.5, 53.2, 124.5], lowRearArch: onArch('rear', -1, 53.2, 133.5), lowBehindRear: onArch('rear', 1, 54, 131.5), lowRearCorner: [628, 55.5, 109.5], lowTail: [647, 59.5, 73],
  bumperLineArch: onArch('rear', 1, 77.7, 133.2), bumperLineCorner: [630.5, 77.7, 112.5], bumperLineTail: [650, 77.7, 72.5],
  // Sill: the lowest line.
  chinCorner: [24, 27, 72], sillFrontCorner: [40, 26, 95], sillFrontArch: onArch('front', -1, 25, 125), sillBehindFront: onArch('front', 1, 25, 130), sillDoorFront: [247.7, 25, 122], sillMiddle: [305, 25, 116.5],
  sillDoorRear: [382, 25, 121.5], sillRearArch: onArch('rear', -1, 25, 130), sillBehindRear: onArch('rear', 1, 25, 128), sillRearCorner: [622, 26, 105], rearChinCorner: [636, 27, 70],
  // Above the wheel arches.
  archFrontTop: onArch('front', 0, 106.35, 132), archRearTop: onArch('rear', 0, 106.35, 132),
  fenderFrontHigh: [64.5, 99.5, 125.5], fenderRearHigh: [167.8, 107, 129.2], quarterFrontHigh: [471.8, 109, 128.2], quarterRearHigh: [567.8, 109, 127.6],
  // Door.
  doorFrontHigh: [234.4, 108, 121.8], doorFrontLow: [236.2, 45.7, 123.2], doorFrontFoot: [247.7, 38.2, 121.8], doorRearHigh: [420, 106, 126.2], doorFootMiddle: [312, 38, 115.2], doorRearLow: [397, 45, 123.4], doorRearFoot: [382, 38.4, 121.4],
  // Tail.
  tailLip: [634.5, 151.6, 55.6], tailLipCorner: [629.5, 149.2, 74.4], tailCutSide: [634.5, 134.6, 55], tailCutCorner: [630.5, 133.2, 78],
  // Floor, on the center line and beside the wheels.
  floorFront: [69.5, 25, 0], floorBehindFront: [170.5, 25, 0], floorRear: [469.5, 25, 0], floorBehindRear: [570.5, 25, 0],
  wellFront: [69.5, 25, 87.2], wellBehindFront: [170.5, 25, 87.2], wellRear: [469.5, 25, 87.2], wellBehindRear: [570.5, 25, 87.2],
} as const satisfies Record<string, XYZ>

type P = keyof typeof POINTS
const line = (points: P[], edge: number, drawn?: View[], corners?: Partial<Record<P, number>>, kind: Line['kind'] = 'curve'): Line => ({ points, kind, edge, drawn, corners: corners as Line['corners'] })
const straight = (points: P[], edge: number, drawn?: View[]): Line => ({ points, kind: 'straight', edge, drawn })
const arch = (wheel: Wheel, points: P[]): Line => ({ points, kind: { arcOf: wheel }, edge: 1, drawn: ['side'] })

const LINES = {
  // Along the car.
  center: line(
    ['frontChin', 'noseLow', 'frontBumper', 'noseTop', 'hoodFront', 'hoodMiddle', 'cowl', 'windshieldMiddle', 'roofStart', 'roofTop', 'roofRear', 'roofEnd', 'rearWindowHigh', 'rearWindowLow', 'rearWindowEnd', 'trunkMiddle', 'tailTop', 'tailCut', 'rearBumper', 'bumperLineCenter', 'tailLow', 'rearChin'],
    0, ['side'], { noseLow: 0.4, noseTop: 0.5, hoodFront: 0.6, cowl: 1, tailTop: 1, tailCut: 1, rearBumper: 0.7, tailLow: 0.5 },
  ),
  hoodEdge: line(['hoodCorner', 'hoodSide', 'hoodSideMiddle', 'windshieldFoot'], 0.6, ['top', 'front'], { hoodSide: 0.3 }),
  windshieldEdge: line(['windshieldFoot', 'windshieldLowSide', 'windshieldSide', 'windshieldHighSide', 'windshieldTop'], 0.8, ['side', 'top', 'front']),
  roofEdge: line(['windshieldTop', 'roofSideFront', 'roofSide', 'roofSideMiddle', 'roofSideRear', 'rearWindowTop'], 0.3, ['side', 'top']),
  rearWindowEdge: line(['rearWindowTop', 'rearWindowSide', 'rearWindowFoot'], 0.8, ['side', 'top', 'rear']),
  windowLine: line(['windowFront', 'windowFrontLow', 'windowFrontHigh', 'windowFrontTop', 'windowRise', 'windowTop', 'pillarTop', 'windowRear', 'windowRearLow', 'windowTip'], 0.8, ['side']),
  windowBack: straight(['windowTip', 'windowEnd'], 0.8, ['side']),
  belt: line(['windowFront', 'beltMiddle', 'pillarFoot', 'windowEnd'], 0.7, ['side', 'top']),
  beltRear: line(['windowEnd', 'cabinRear'], 0.4, ['top']),
  shoulder: line(['noseCorner', 'shoulderNose', 'shoulderFront', 'shoulderBehindFront', 'shoulderDoorFront', 'shoulderMiddle', 'shoulderDoorRear', 'shoulderBeforeRear', 'shoulderRear', 'shoulderBehindRear', 'tailCorner'], 0.3),
  bodyEdgeFront: line(['frontBumper', 'noseEdge', 'frontCorner', 'edgeNoseSide', 'edgeFrontArch'], 0.2),
  bodyEdge: line(['edgeBehindFront', 'edgeDoorFront', 'edgeMiddle', 'edgeDoorRear', 'edgeRearArch'], 0.1),
  bodyEdgeRear: line(['edgeBehindRear', 'rearCorner', 'tailEdge', 'rearBumper'], 0.3),
  lowerBodyFront: line(['noseLow', 'lowNose', 'lowFrontCorner', 'lowFrontArch'], 0.1),
  lowerBody: line(['lowBehindFront', 'lowDoorFront', 'lowMiddle', 'lowDoorRear', 'lowRearArch'], 0.1),
  lowerBodyRear: line(['lowBehindRear', 'lowRearCorner', 'lowTail', 'tailLow'], 0.1),
  rearBumperLine: line(['bumperLineArch', 'bumperLineCorner', 'bumperLineTail', 'bumperLineCenter'], 0.4, ['side', 'rear']),
  sillFront: line(['frontChin', 'chinCorner', 'sillFrontCorner', 'sillFrontArch'], 1, ['side']),
  sill: line(['sillBehindFront', 'sillDoorFront', 'sillMiddle', 'sillDoorRear', 'sillRearArch'], 1, ['side']),
  sillRear: line(['sillBehindRear', 'sillRearCorner', 'rearChinCorner', 'rearChin'], 1, ['side']),
  // Across the car.
  hoodFrontLine: line(['noseTop', 'hoodCorner'], 0.6, ['front']),
  noseLine: line(['hoodCorner', 'noseCorner'], 0.2),
  hoodBend: line(['hoodFront', 'hoodSide'], 0.2),
  windshieldLow: line(['cowl', 'windshieldBase', 'windshieldFoot'], 0.8, ['side', 'top', 'front']),
  windshieldHigh: line(['roofStart', 'windshieldHeader', 'windshieldTop'], 0.5, ['side', 'top', 'front']),
  rearWindowHigh: line(['roofEnd', 'rearWindowHeader', 'rearWindowTop'], 0.5, ['side', 'top', 'rear']),
  rearWindowLow: line(['rearWindowEnd', 'rearWindowBase', 'rearWindowFoot'], 0.6, ['side', 'top', 'rear']),
  trunkSide: line(['rearWindowFoot', 'tailLipCorner'], 0.6, ['top']),
  tailLipLine: line(['tailTop', 'tailLip', 'tailLipCorner', 'tailCorner'], 0.9, ['top']),
  tailCutLine: line(['tailCut', 'tailCutSide', 'tailCutCorner', 'tailCorner'], 0.7),
  // Short lines that close the panels.
  windshieldPillarFoot: straight(['windshieldFoot', 'windowFront'], 0.5, ['side', 'top']),
  windshieldPillarTop: straight(['windshieldTop', 'windowRise'], 0),
  rearPillarTop: straight(['rearWindowTop', 'windowRearLow'], 0),
  rearPillarSide: straight(['windowTip', 'rearWindowSide'], 0),
  rearPillarFoot: straight(['rearWindowFoot', 'cabinRear'], 0.4, ['top']),
  tailLipEnd: straight(['tailLipCorner', 'tailCutCorner'], 0.5),
  noseSide: line(['noseCorner', 'frontCorner', 'lowFrontCorner', 'sillFrontCorner'], 0.1),
  fenderFront: line(['shoulderNose', 'fenderFrontHigh', 'edgeFrontArch'], 0),
  fenderRear: line(['shoulderBehindFront', 'fenderRearHigh', 'edgeBehindFront'], 0),
  quarterFront: line(['shoulderBeforeRear', 'quarterFrontHigh', 'edgeRearArch'], 0),
  quarterRear: line(['shoulderBehindRear', 'quarterRearHigh', 'edgeBehindRear'], 0),
  quarterTop: straight(['cabinRear', 'shoulderBehindRear'], 0),
  tailSide: line(['tailCorner', 'rearCorner', 'bumperLineCorner', 'lowRearCorner', 'sillRearCorner'], 0.1),
  archFront: arch('front', ['sillFrontArch', 'lowFrontArch', 'edgeFrontArch', 'archFrontTop', 'edgeBehindFront', 'lowBehindFront', 'sillBehindFront']),
  archRear: arch('rear', ['sillRearArch', 'lowRearArch', 'edgeRearArch', 'archRearTop', 'edgeBehindRear', 'bumperLineArch', 'lowBehindRear', 'sillBehindRear']),
  // Door.
  doorFront: line(['windowFront', 'shoulderDoorFront', 'doorFrontHigh', 'edgeDoorFront', 'lowDoorFront', 'doorFrontLow', 'doorFrontFoot'], 0.2, ['side']),
  doorRear: line(['pillarFoot', 'shoulderDoorRear', 'doorRearHigh', 'edgeDoorRear', 'lowDoorRear', 'doorRearLow', 'doorRearFoot'], 0.2, ['side'], { edgeDoorRear: 0.3, lowDoorRear: 0.6 }),
  doorFoot: line(['doorFrontFoot', 'doorFootMiddle', 'doorRearFoot'], 0.2, ['side']),
  sillPanelFront: straight(['doorFrontFoot', 'sillDoorFront'], 0),
  sillPanelRear: straight(['doorRearFoot', 'sillDoorRear'], 0),
  windowPillar: straight(['pillarTop', 'pillarFoot'], 0.8, ['side']),
  // Floor.
  floor: straight(['frontChin', 'floorFront', 'floorBehindFront', 'floorRear', 'floorBehindRear', 'rearChin'], 0),
  floorSide: straight(['wellFront', 'wellBehindFront'], 1),
  floorSideRear: straight(['wellRear', 'wellBehindRear'], 1),
  floorAcrossFront: straight(['floorFront', 'wellFront', 'sillFrontArch'], 0),
  floorAcrossBehindFront: straight(['floorBehindFront', 'wellBehindFront', 'sillBehindFront'], 0),
  floorAcrossRear: straight(['floorRear', 'wellRear', 'sillRearArch'], 0),
  floorAcrossBehindRear: straight(['floorBehindRear', 'wellBehindRear', 'sillBehindRear'], 0),
} satisfies Record<string, Line>

const body = (along: number, across: number, ...faces: P[][][]): Panel => ({ kind: 'body', faces, roundness: { along, across } })
const glass = (along: number, across: number, ...faces: P[][][]): Panel => ({ kind: 'glass', faces, roundness: { along, across }, depth: -1 })

// Roundness is a first try: its final values come from the approved 3D model.
const PANELS = {
  hood: body(0, 0,
    [['hoodFront', 'noseTop'], ['noseTop', 'hoodCorner'], ['hoodCorner', 'hoodSide'], ['hoodSide', 'hoodFront']],
    [['cowl', 'hoodFront'], ['hoodFront', 'hoodSide'], ['hoodSide', 'windshieldFoot'], ['windshieldFoot', 'cowl']],
  ),
  windshield: glass(0, 0, [['roofStart', 'cowl'], ['cowl', 'windshieldFoot'], ['windshieldFoot', 'windshieldTop'], ['windshieldTop', 'roofStart']]),
  roof: body(0, 0.6, [['roofEnd', 'roofStart'], ['roofStart', 'windshieldTop'], ['windshieldTop', 'rearWindowTop'], ['rearWindowTop', 'roofEnd']]),
  rearWindow: glass(0, 0, [['rearWindowEnd', 'roofEnd'], ['roofEnd', 'rearWindowTop'], ['rearWindowTop', 'rearWindowFoot'], ['rearWindowFoot', 'rearWindowEnd']]),
  trunk: body(0, 0,
    [['tailTop', 'rearWindowEnd'], ['rearWindowEnd', 'rearWindowFoot'], ['rearWindowFoot', 'tailLipCorner'], ['tailLipCorner', 'tailTop']],
    [['tailCutCorner', 'tailCut'], ['tailCut', 'tailTop'], ['tailTop', 'tailLipCorner'], ['tailLipCorner', 'tailCutCorner']],
    [['tailCorner', 'tailCutCorner'], ['tailCutCorner', 'tailLipCorner'], ['tailLipCorner', 'tailCorner']],
  ),
  sideWindowFront: glass(0, 0.5, [['windowFront', 'pillarFoot'], ['pillarFoot', 'pillarTop'], ['pillarTop', 'windowFront']]),
  sideWindowRear: glass(0, 0.5, [['pillarFoot', 'windowEnd'], ['windowEnd', 'windowTip'], ['windowTip', 'pillarTop'], ['pillarTop', 'pillarFoot']]),
  windowFrame: body(0, 0,
    [['windowFront', 'windowRise'], ['windowRise', 'windshieldTop'], ['windshieldTop', 'windshieldFoot'], ['windshieldFoot', 'windowFront']],
    [['windowRise', 'windowRearLow'], ['windowRearLow', 'rearWindowTop'], ['rearWindowTop', 'windshieldTop'], ['windshieldTop', 'windowRise']],
    [['windowTip', 'rearWindowSide'], ['rearWindowSide', 'rearWindowTop'], ['rearWindowTop', 'windowRearLow'], ['windowRearLow', 'windowTip']],
    [['windowEnd', 'cabinRear'], ['cabinRear', 'rearWindowFoot', 'rearWindowSide'], ['rearWindowSide', 'windowTip'], ['windowTip', 'windowEnd']],
  ),
  frontFender: body(0, 0,
    [['noseCorner', 'shoulderDoorFront'], ['shoulderDoorFront', 'windowFront', 'windshieldFoot'], ['windshieldFoot', 'hoodCorner'], ['hoodCorner', 'noseCorner']],
    [['frontCorner', 'edgeFrontArch'], ['edgeFrontArch', 'shoulderNose'], ['shoulderNose', 'noseCorner'], ['noseCorner', 'frontCorner']],
    [['edgeFrontArch', 'edgeBehindFront'], ['edgeBehindFront', 'shoulderBehindFront'], ['shoulderBehindFront', 'shoulderNose'], ['shoulderNose', 'edgeFrontArch']],
    [['edgeBehindFront', 'edgeDoorFront'], ['edgeDoorFront', 'shoulderDoorFront'], ['shoulderDoorFront', 'shoulderBehindFront'], ['shoulderBehindFront', 'edgeBehindFront']],
    [['lowBehindFront', 'lowDoorFront'], ['lowDoorFront', 'edgeDoorFront'], ['edgeDoorFront', 'edgeBehindFront'], ['edgeBehindFront', 'lowBehindFront']],
    [['sillBehindFront', 'sillDoorFront'], ['sillDoorFront', 'doorFrontFoot', 'lowDoorFront'], ['lowDoorFront', 'lowBehindFront'], ['lowBehindFront', 'sillBehindFront']],
  ),
  door: body(0, 1,
    [['shoulderDoorFront', 'shoulderDoorRear'], ['shoulderDoorRear', 'pillarFoot'], ['pillarFoot', 'windowFront'], ['windowFront', 'shoulderDoorFront']],
    [['edgeDoorFront', 'edgeDoorRear'], ['edgeDoorRear', 'shoulderDoorRear'], ['shoulderDoorRear', 'shoulderDoorFront'], ['shoulderDoorFront', 'edgeDoorFront']],
    [['lowDoorFront', 'lowDoorRear'], ['lowDoorRear', 'edgeDoorRear'], ['edgeDoorRear', 'edgeDoorFront'], ['edgeDoorFront', 'lowDoorFront']],
    [['doorFrontFoot', 'doorRearFoot'], ['doorRearFoot', 'lowDoorRear'], ['lowDoorRear', 'lowDoorFront'], ['lowDoorFront', 'doorFrontFoot']],
  ),
  sideSill: body(0, 0, [['sillDoorFront', 'sillDoorRear'], ['sillDoorRear', 'doorRearFoot'], ['doorRearFoot', 'doorFrontFoot'], ['doorFrontFoot', 'sillDoorFront']]),
  rearFender: body(0, 0,
    [['shoulderDoorRear', 'shoulderBehindRear'], ['shoulderBehindRear', 'cabinRear'], ['cabinRear', 'windowEnd', 'pillarFoot'], ['pillarFoot', 'shoulderDoorRear']],
    [['shoulderBehindRear', 'tailCorner'], ['tailCorner', 'tailLipCorner'], ['tailLipCorner', 'rearWindowFoot'], ['rearWindowFoot', 'cabinRear', 'shoulderBehindRear']],
    [['edgeDoorRear', 'edgeRearArch'], ['edgeRearArch', 'shoulderBeforeRear'], ['shoulderBeforeRear', 'shoulderDoorRear'], ['shoulderDoorRear', 'edgeDoorRear']],
    [['edgeRearArch', 'edgeBehindRear'], ['edgeBehindRear', 'shoulderBehindRear'], ['shoulderBehindRear', 'shoulderBeforeRear'], ['shoulderBeforeRear', 'edgeRearArch']],
    [['edgeBehindRear', 'rearCorner'], ['rearCorner', 'tailCorner'], ['tailCorner', 'shoulderBehindRear'], ['shoulderBehindRear', 'edgeBehindRear']],
    [['lowDoorRear', 'lowRearArch'], ['lowRearArch', 'edgeRearArch'], ['edgeRearArch', 'edgeDoorRear'], ['edgeDoorRear', 'lowDoorRear']],
    [['sillDoorRear', 'sillRearArch'], ['sillRearArch', 'lowRearArch'], ['lowRearArch', 'lowDoorRear'], ['lowDoorRear', 'doorRearFoot', 'sillDoorRear']],
  ),
  frontBumper: body(0, 0,
    [['frontBumper', 'frontCorner'], ['frontCorner', 'noseCorner'], ['noseCorner', 'hoodCorner', 'noseTop'], ['noseTop', 'frontBumper']],
    [['noseLow', 'lowFrontCorner'], ['lowFrontCorner', 'frontCorner'], ['frontCorner', 'frontBumper'], ['frontBumper', 'noseLow']],
    [['frontChin', 'sillFrontCorner'], ['sillFrontCorner', 'lowFrontCorner'], ['lowFrontCorner', 'noseLow'], ['noseLow', 'frontChin']],
    [['lowFrontCorner', 'lowFrontArch'], ['lowFrontArch', 'edgeFrontArch'], ['edgeFrontArch', 'frontCorner'], ['frontCorner', 'lowFrontCorner']],
    [['sillFrontCorner', 'sillFrontArch'], ['sillFrontArch', 'lowFrontArch'], ['lowFrontArch', 'lowFrontCorner'], ['lowFrontCorner', 'sillFrontCorner']],
  ),
  tail: body(0, 0,
    [['rearCorner', 'rearBumper'], ['rearBumper', 'tailCut'], ['tailCut', 'tailCorner'], ['tailCorner', 'rearCorner']],
  ),
  rearBumper: body(0, 0,
    [['bumperLineCorner', 'bumperLineCenter'], ['bumperLineCenter', 'rearBumper'], ['rearBumper', 'rearCorner'], ['rearCorner', 'bumperLineCorner']],
    [['bumperLineArch', 'bumperLineCorner'], ['bumperLineCorner', 'rearCorner'], ['rearCorner', 'edgeBehindRear'], ['edgeBehindRear', 'bumperLineArch']],
    [['lowRearCorner', 'tailLow'], ['tailLow', 'bumperLineCenter'], ['bumperLineCenter', 'bumperLineCorner'], ['bumperLineCorner', 'lowRearCorner']],
    [['lowBehindRear', 'lowRearCorner'], ['lowRearCorner', 'bumperLineCorner'], ['bumperLineCorner', 'bumperLineArch'], ['bumperLineArch', 'lowBehindRear']],
    [['sillRearCorner', 'rearChin'], ['rearChin', 'tailLow'], ['tailLow', 'lowRearCorner'], ['lowRearCorner', 'sillRearCorner']],
    [['sillBehindRear', 'sillRearCorner'], ['sillRearCorner', 'lowRearCorner'], ['lowRearCorner', 'lowBehindRear'], ['lowBehindRear', 'sillBehindRear']],
  ),
  floor: body(0, 0,
    [['frontChin', 'floorFront'], ['floorFront', 'sillFrontArch'], ['sillFrontArch', 'frontChin']],
    [['floorFront', 'floorBehindFront'], ['floorBehindFront', 'wellBehindFront'], ['wellBehindFront', 'wellFront'], ['wellFront', 'floorFront']],
    [['floorBehindFront', 'floorRear'], ['floorRear', 'sillRearArch'], ['sillRearArch', 'sillBehindFront'], ['sillBehindFront', 'floorBehindFront']],
    [['floorRear', 'floorBehindRear'], ['floorBehindRear', 'wellBehindRear'], ['wellBehindRear', 'wellRear'], ['wellRear', 'floorRear']],
    [['floorBehindRear', 'rearChin'], ['rearChin', 'sillBehindRear'], ['sillBehindRear', 'floorBehindRear']],
  ),
} satisfies Record<string, Panel>

const OPENINGS: Record<string, Opening> = {
  headlight: { panels: ['frontFender', 'frontBumper'], points: [[25.2, 95.8, 71.1], [57.2, 112.8, 116.1], [58.6, 104, 120.5], [25.3, 90.3, 84.2]], depth: -1.6, drawn: ['front', 'side'] },
  grille: { panels: ['frontBumper'], points: [[-0.2, 79.2, 0], [6.2, 79.2, 61], [12.8, 64.5, 72.6], [14.6, 40.2, 61], [7.4, 40.2, 0]], open: true, depth: -3.2, drawn: ['front'] },
  intake: { panels: ['frontBumper'], points: [[25.7, 58.7, 90], [61, 63, 126.3], [59, 42, 121.9], [34.4, 40.2, 94.3]], depth: -3.2, drawn: ['front', 'side'] },
  taillight: { panels: ['tail', 'rearFender'], points: [[637.5, 129.8, 58.1], [593.3, 128.9, 113.2], [590.2, 117.8, 120.5], [641, 119.5, 74]], depth: -0.8, drawn: ['rear', 'side'] },
  trunkLine: { panels: ['tail'], points: [[645.2, 125.4, 0], [644.5, 125.4, 32], [640.5, 125.4, 60]], open: true, depth: 0, drawn: ['rear'] },
  plate: { panels: ['tail', 'rearBumper'], points: [[659, 108.4, 0], [656.8, 108.4, 39.2], [657.6, 87.9, 34.8], [658.6, 87.9, 0]], open: true, depth: -1.6, drawn: ['rear'] },
  diffuser: { panels: ['rearBumper'], points: [[652.4, 51.3, 0], [644.4, 51.3, 72.6], [634.3, 30.9, 81.3], [645.3, 30.9, 0]], open: true, depth: -3.2, drawn: ['rear'] },
  exhaust: { panels: ['rearBumper'], points: [[635.9, 44, 90], [616.1, 44, 116.1], [616.5, 34.7, 113.2], [631.6, 34.7, 92.9]], depth: -3.2, drawn: ['rear'] },
  handle: { panels: ['door'], points: [[369.8, 128.3, 112.2], [393.7, 129.2, 113.3], [393.7, 123, 117.2], [369.8, 122.2, 115.7]], depth: 1.6, drawn: ['side'] },
}

export const COUPE_MAP: CarMap = {
  archetype: 'coupe',
  version: 1,
  points: POINTS,
  lines: LINES,
  panels: PANELS,
  openings: OPENINGS,
  wheels: WHEELS,
  arches: { front: ARCH, rear: ARCH },
  mirror: {
    foot: [277, 149, 92.8],
    near: [[268.8, 146.5, 101], [266, 158.3, 101], [273, 163.6, 101], [289.8, 161.3, 101], [291.2, 150, 101], [282.8, 146.8, 101]],
    far: [[268.8, 146.5, 135], [266, 158.3, 135], [273, 163.6, 135], [289.8, 161.3, 135], [291.2, 150, 135], [282.8, 146.8, 135]],
  },
  places: {
    frontWheel: { at: [120, 50, 112.1] }, rearWheel: { at: [520, 50, 112.1] },
    frontBumper: { panel: 'frontBumper' }, rearBumper: { panel: 'rearBumper' }, hood: { panel: 'hood' }, roof: { panel: 'roof' }, side: { panel: 'sideSill' }, trunk: { panel: 'trunk' },
  },
}
