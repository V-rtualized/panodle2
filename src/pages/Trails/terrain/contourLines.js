import { METRES_PER_SCENE_UNIT } from './terrainProjection'

/**
 * Draws elevation lines (contours) on a terrain material, in its shader.
 * The elevation of each pixel comes back from the mesh height, so the lines
 * follow the mesh exactly and stay one or two pixels wide at any zoom.
 */
export const addContourLines = (
  material,
  {
    baseElevation,
    verticalExaggeration,
    intervalMetres = 100,
    widthPixels = 1.2,
    strength = 0.175
  }
) => {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.contourBaseElevation = { value: baseElevation }
    shader.uniforms.contourMetresPerUnit = {
      value: METRES_PER_SCENE_UNIT / verticalExaggeration
    }
    shader.uniforms.contourInterval = { value: intervalMetres }
    shader.uniforms.contourWidth = { value: widthPixels }
    shader.uniforms.contourStrength = { value: strength }

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vHeight;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvHeight = position.y;'
      )

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        [
          '#include <common>',
          'varying float vHeight;',
          'uniform float contourBaseElevation;',
          'uniform float contourMetresPerUnit;',
          'uniform float contourInterval;',
          'uniform float contourWidth;',
          'uniform float contourStrength;'
        ].join('\n')
      )
      .replace(
        '#include <color_fragment>',
        [
          '#include <color_fragment>',
          '{',
          '  float steps = (vHeight * contourMetresPerUnit + contourBaseElevation) / contourInterval;',
          '  float pixelsFromLine = abs(fract(steps - 0.5) - 0.5) / max(fwidth(steps), 1e-6);',
          '  float onLine = 1.0 - smoothstep(contourWidth * 0.5, contourWidth * 0.5 + 1.0, pixelsFromLine);',
          '  diffuseColor.rgb *= 1.0 - contourStrength * onLine;',
          '}'
        ].join('\n')
      )
  }
}
