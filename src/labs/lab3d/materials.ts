import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { RenderStyle } from './params'

// The four render styles under test. Each gives the car's material slots
// (pipeline names: paint, glass, rim, tire) plus its own scene mood.

export type StyleMaterials = { paint: THREE.Material; glass: THREE.Material; rim: THREE.Material; tire: THREE.Material }

export const STYLE_LABELS: Record<RenderStyle, string> = {
  base: 'Base',
  realistic: 'Realistic',
  clay: 'Clay',
  glass: 'Glass',
}

export const BACKGROUND: Record<RenderStyle, string> = {
  base: '#efe8de',
  realistic: '#d9dde2',
  clay: '#e6e1da',
  glass: '#dde4ea',
}

export function useStyleMaterials(style: RenderStyle, paint: string): StyleMaterials {
  const m = useMemo<StyleMaterials>(() => {
    switch (style) {
      case 'realistic':
        return {
          paint: new THREE.MeshPhysicalMaterial({ color: paint, metalness: 0.6, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.04 }),
          glass: new THREE.MeshPhysicalMaterial({ color: '#0d1014', metalness: 0.2, roughness: 0.04, clearcoat: 1 }),
          rim: new THREE.MeshStandardMaterial({ color: '#c9ccd1', metalness: 1, roughness: 0.18 }),
          tire: new THREE.MeshStandardMaterial({ color: '#151515', roughness: 0.85 }),
        }
      case 'clay': {
        const clay = new THREE.MeshStandardMaterial({ color: '#d8d2c8', roughness: 1 })
        return { paint: clay, glass: clay, rim: clay, tire: new THREE.MeshStandardMaterial({ color: '#bdb6ab', roughness: 1 }) }
      }
      case 'glass':
        return {
          // Whole car is see-through: tinted body, clear cabin, frosted wheels.
          paint: new THREE.MeshPhysicalMaterial({ color: new THREE.Color(paint).lerp(new THREE.Color('#ffffff'), 0.65), transmission: 1, thickness: 0.25, roughness: 0.04, ior: 1.5, attenuationColor: new THREE.Color(paint), attenuationDistance: 1.5, specularIntensity: 1 }),
          glass: new THREE.MeshPhysicalMaterial({ color: '#cfe3f0', transmission: 1, thickness: 0.1, roughness: 0.0, ior: 1.5 }),
          rim: new THREE.MeshPhysicalMaterial({ color: '#ffffff', transmission: 1, thickness: 0.3, roughness: 0.1 }),
          tire: new THREE.MeshPhysicalMaterial({ color: '#9aa3ad', transmission: 0.9, thickness: 0.4, roughness: 0.3 }),
        }
      default:
        // Base: soft scale-model look, satin paint, warm studio.
        return {
          paint: new THREE.MeshStandardMaterial({ color: paint, roughness: 0.42, metalness: 0.05 }),
          glass: new THREE.MeshStandardMaterial({ color: '#232a33', roughness: 0.15, metalness: 0.3 }),
          rim: new THREE.MeshStandardMaterial({ color: '#e8e4dc', roughness: 0.35, metalness: 0.4 }),
          tire: new THREE.MeshStandardMaterial({ color: '#2a2726', roughness: 0.9 }),
        }
    }
  }, [style, paint])

  useEffect(() => () => new Set(Object.values(m)).forEach((mat) => mat.dispose()), [m])
  return m
}

