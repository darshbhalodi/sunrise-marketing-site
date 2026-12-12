/* MeshStandardMaterial patched with a heat field. Temperature is highest at the cut end
   (+x) and creeps along the bar as uSpread grows. Glowing steel also loses its metallic
   sheen, so the base colour darkens and the surface turns matte as it heats. */
import * as THREE from 'three'
import type { Surface } from './textures'

export type HeatUniforms = {
  uTemp: { value: number }
  uSpread: { value: number }
  uLen: { value: number }
  uTime: { value: number }
}

export const makeHeatUniforms = (length: number): HeatUniforms => ({
  uTemp: { value: 20 },
  uSpread: { value: 1 },
  uLen: { value: length },
  uTime: { value: 0 },
})

const RAMP = /* glsl */ `
uniform float uTemp;
uniform float uSpread;
uniform float uTime;
varying float vHeatX;
vec3 heatRamp(float t) {
  vec3 c = vec3(0.32, 0.03, 0.01);
  c = mix(c, vec3(0.78, 0.10, 0.03), smoothstep(500.0, 700.0, t));
  c = mix(c, vec3(1.00, 0.32, 0.06), smoothstep(700.0, 900.0, t));
  c = mix(c, vec3(1.00, 0.55, 0.14), smoothstep(900.0, 1050.0, t));
  c = mix(c, vec3(1.00, 0.78, 0.42), smoothstep(1050.0, 1220.0, t));
  c = mix(c, vec3(1.00, 0.95, 0.84), smoothstep(1220.0, 1420.0, t));
  return c;
}
`

export function heatMaterial(surface: Surface, u: HeatUniforms, metalness: number, brushed: boolean) {
  // Brushed bright bar: physical material with anisotropy so highlights stretch across the
  // grain like the photos. Hot-rolled faces use the cheaper standard material.
  const opts = {
    color: '#ffffff',
    map: surface.map,
    roughnessMap: surface.roughnessMap,
    roughness: 1,
    normalMap: surface.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    metalness,
    envMapIntensity: brushed ? 1.25 : 1.05,
  }
  const m = brushed
    ? new THREE.MeshPhysicalMaterial({ ...opts, anisotropy: 0.55, anisotropyRotation: Math.PI / 2 })
    : new THREE.MeshStandardMaterial(opts)
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u)
    shader.vertexShader =
      'uniform float uLen;\nvarying float vHeatX;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n  vHeatX = transformed.x / uLen + 0.5;',
      )
    shader.fragmentShader =
      RAMP +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
  float reach = clamp(uSpread, 0.0, 1.0);
  float local = smoothstep(1.0 - reach - 0.24, 1.0 - reach + 0.04, vHeatX);
  float flick = sin(vHeatX * 47.0 + uTime * 3.1) * 0.5 + sin(vHeatX * 113.0 - uTime * 5.3) * 0.5;
  float T = 20.0 + (uTemp - 20.0) * local * (1.0 + flick * 0.03);
  float glow = clamp((T - 470.0) / 830.0, 0.0, 1.0);
  totalEmissiveRadiance += heatRamp(T) * glow * glow * 2.1;
  float soak = clamp((T - 360.0) / 520.0, 0.0, 1.0);
  diffuseColor.rgb *= mix(1.0, 0.16, soak);
  metalnessFactor = mix(metalnessFactor, 0.15, soak);
  roughnessFactor = mix(roughnessFactor, 0.8, soak);`,
      )
  }
  m.customProgramCacheKey = () => 'sunrise-heat'
  return m
}
