import * as T from 'three';
import { STORE } from '../config.js';

export function captureStorefrontReflection(renderer, scene, sky, glass, staticGroups) {
  const type = renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType;
  const target = new T.WebGLCubeRenderTarget(128, { type });
  const probe = new T.CubeCamera(0.08, 120, target);
  probe.position.set(0, 1.79, STORE.front + 0.18);

  // Capture static surroundings without freezing the player or the glass into its own reflection.
  const hidden = scene.children.filter((object) =>
    object.visible && object !== sky && !object.isLight && !staticGroups.includes(object));
  const skyPosition = sky.position.clone();
  const glassVisible = glass.visible;
  const previousTarget = renderer.getRenderTarget();
  const previousFace = renderer.getActiveCubeFace();
  const previousMip = renderer.getActiveMipmapLevel();
  const xrEnabled = renderer.xr.enabled;
  const shadowAutoUpdate = renderer.shadowMap.autoUpdate;
  const shadowNeedsUpdate = renderer.shadowMap.needsUpdate;

  try {
    for (const object of hidden) object.visible = false;
    glass.visible = false;
    sky.position.copy(probe.position);
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = false;
    probe.update(renderer, scene);
    glass.envMap = target.texture;
    glass.needsUpdate = true;
    return true;
  } catch (error) {
    target.dispose();
    console.warn('Using procedural storefront reflections:', error);
    return false;
  } finally {
    renderer.setRenderTarget(previousTarget, previousFace, previousMip);
    renderer.xr.enabled = xrEnabled;
    renderer.shadowMap.autoUpdate = shadowAutoUpdate;
    renderer.shadowMap.needsUpdate = shadowNeedsUpdate;
    sky.position.copy(skyPosition);
    glass.visible = glassVisible;
    for (const object of hidden) object.visible = true;
  }
}

// A small HDR probe of the showroom, with the door and lamps in world directions.
export function showroomReflection(fixtures) {
  const width = 256;
  const height = 128;
  const pixels = new Float32Array(width * height * 4);
  const originY = 0.68;
  const originZ = (STORE.front + STORE.back) / 2;
  const halfWidth = STORE.width / 2;
  const falloff = T.MathUtils.smoothstep;
  for (let row = 0; row < height; row++) {
    const latitude = ((row + 0.5) / height - 0.5) * Math.PI;
    const dy = Math.sin(latitude);
    const radius = Math.cos(latitude);
    for (let col = 0; col < width; col++) {
      const longitude = ((col + 0.5) / width - 0.5) * Math.PI * 2;
      const dx = Math.cos(longitude) * radius;
      const dz = Math.sin(longitude) * radius;
      const toSide = halfWidth / Math.abs(dx);
      const toHeight = dy > 0 ? (STORE.wallHeight - originY) / dy : -originY / dy;
      const toEnd = dz > 0 ? (STORE.front - originZ) / dz : (STORE.back - originZ) / dz;
      let light = 0.22;
      let r = 1;
      let b = 0.91;
      if (toHeight < Math.min(toSide, toEnd)) {
        if (dy > 0) {
          const x = dx * toHeight;
          const z = originZ + dz * toHeight;
          light = 0.27;
          for (const fixture of fixtures) {
            const length = 1 - falloff(Math.abs(x - fixture.x), 1.05, 1.35);
            const throat = 1 - falloff(Math.abs(z - fixture.z), 0.055, 0.17);
            light += length * throat * 9.5;
          }
        } else {
          light = 0.115;
          r = 1.24;
          b = 0.69;
        }
      } else if (dz > 0 && toEnd < toSide) {
        const y = originY + dy * toEnd;
        const x = dx * toEnd;
        const door = Math.abs(x) <= STORE.entryWidth / 2;
        light += falloff(y, door ? 0.03 : 0.55, door ? 0.15 : 0.76)
          * (1 - falloff(y, 2.75, 3.03)) * (door ? 2.3 : 1.25);
        r = 0.89;
        b = 1.13;
      }
      pixels.set([light * r, light, light * b, 1], (row * width + col) * 4);
    }
  }
  const texture = new T.DataTexture(pixels, width, height, T.RGBAFormat, T.FloatType);
  texture.colorSpace = T.LinearSRGBColorSpace;
  texture.mapping = T.EquirectangularReflectionMapping;
  texture.needsUpdate = true;
  return texture;
}

// Reflect the elongated ceiling diffusers on the floor without rendering the room twice.
export function reflectFixturesOnFloor(material, fixtures) {
  const lights = fixtures.map(({ x, z, intensity }) => new T.Vector3(x, z, intensity / 38));
  material.customProgramCacheKey = () => `floor-ceiling-reflections/${lights.length}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.ceilingDiffusers = { value: lights };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFloorPoint;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vFloorPoint = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vFloorPoint;
        uniform vec3 ceilingDiffusers[${lights.length}];`)
      .replace('#include <opaque_fragment>', `
        vec3 reflectedView = reflect(normalize(vFloorPoint - cameraPosition), vec3(0.0, 1.0, 0.0));
        float vertical = clamp(reflectedView.y, 0.015, 1.0);
        float distanceToCeiling = (3.87 - vFloorPoint.y) / vertical;
        vec2 ceilingPoint = vFloorPoint.xz + reflectedView.xz * distanceToCeiling;
        float blur = clamp(distanceToCeiling * 0.038, 0.18, 0.72);
        float fixtureSheen = 0.0;
        for (int i = 0; i < ${lights.length}; ++i) {
          vec2 offset = abs(ceilingPoint - ceilingDiffusers[i].xy);
          float lengthMask = 1.0 - smoothstep(1.10, 1.35 + blur, offset.x);
          float widthMask = 1.0 - smoothstep(0.035, 0.10 + blur, offset.y);
          fixtureSheen += lengthMask * widthMask * ceilingDiffusers[i].z;
        }
        float grazing = pow(1.0 - vertical, 3.0);
        float polished = smoothstep(0.051, 0.063, vFloorPoint.y) * (0.45 + 0.55 * vertical);
        outgoingLight += vec3(1.0, 0.97, 0.91) * fixtureSheen * polished * (0.10 + 0.34 * grazing);
        #include <opaque_fragment>`);
  };
}
