import { Vector3 } from 'three';

export function addPlayerContactShadow(materials) {
  const position = { value: new Vector3(1e4, 0, 1e4) };

  for (const material of materials) {
    const compile = material.onBeforeCompile;
    const cacheKey = material.customProgramCacheKey();
    material.customProgramCacheKey = () => `${cacheKey}/player-contact-shadow`;
    material.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      shader.uniforms.playerContactPosition = position;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vContactSurface;')
        .replace('#include <project_vertex>', `#include <project_vertex>
          vContactSurface = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vContactSurface;
          uniform vec3 playerContactPosition;`)
        .replace('#include <tonemapping_fragment>', `
          vec3 contactOffset = vContactSurface - playerContactPosition;
          vec2 footprint = (contactOffset.xz - vec2(0.06, -0.05)) / vec2(0.44, 0.36);
          float footprintFade = 1.0 - smoothstep(0.0, 1.0, dot(footprint, footprint));
          float groundFade = 1.0 - smoothstep(0.09, 0.18, abs(contactOffset.y));
          gl_FragColor.rgb *= 1.0 - 0.32 * footprintFade * groundFade;
          #include <tonemapping_fragment>`);
    };
  }

  return position.value;
}
