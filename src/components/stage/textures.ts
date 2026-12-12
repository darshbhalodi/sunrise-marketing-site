/* Photo textures cut from the product photos by scripts/make-textures.py: colour, roughness
   and a normal map for the long faces of each product, and for the cut end (lathe-faced on
   bright bars, cold-sawn on everything else). */
import * as THREE from 'three'
import type { ShapeId } from '@/data/site'

const END: Partial<Record<ShapeId, string>> = { 'round-bars': 'round-bars', 'hexagonal-bars': 'hexagonal-bars' }

/** Six URLs: side colour, roughness, normal, then the same for the cut end. */
export const textureUrls = (shape: ShapeId) => {
  const end = END[shape] ?? 'sawn'
  return [
    `/tex/${shape}-side.webp`, `/tex/${shape}-side-r.webp`, `/tex/${shape}-side-n.webp`,
    `/tex/${end}-end.webp`, `/tex/${end}-end-r.webp`, `/tex/${end}-end-n.webp`,
  ]
}

export type Surface = { map: THREE.Texture; roughnessMap: THREE.Texture; normalMap: THREE.Texture }

/** Prepare loaded textures. Side UVs run around the section and along the bar; end UVs 0..1. */
export function surfaces(t: THREE.Texture[], aniso: number): { side: Surface; end: Surface } {
  t.forEach((tex, i) => {
    tex.anisotropy = aniso
    tex.colorSpace = i % 3 === 0 ? THREE.SRGBColorSpace : THREE.NoColorSpace
    tex.wrapS = i < 3 ? THREE.MirroredRepeatWrapping : THREE.ClampToEdgeWrapping
    tex.wrapT = THREE.ClampToEdgeWrapping
    tex.needsUpdate = true
  })
  return {
    side: { map: t[0], roughnessMap: t[1], normalMap: t[2] },
    end: { map: t[3], roughnessMap: t[4], normalMap: t[5] },
  }
}
