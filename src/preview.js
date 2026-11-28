import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCameraModel } from './world/cameras.js';

export class ProductPreview {
  constructor(container) {
    this.container = container;
    this.renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    container.append(this.renderer.domElement);
    this.scene = new T.Scene();
    this.scene.background = new T.Color('#273b46');
    this.camera = new T.PerspectiveCamera(36, 1, 0.05, 20);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.autoRotateSpeed = 1.1;
    this.controls.addEventListener('start', () => { this.controls.autoRotate = false; });
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.scene.add(new T.HemisphereLight('#f4f7ff', '#97a8ad', 2));
    for (const [color, intensity, x, y, z] of [
      ['#fff0cf', 3.4, 2, 3, 4],
      ['#abcfea', 3.1, -3, 1, -2],
    ]) {
      const light = new T.DirectionalLight(color, intensity);
      light.position.set(x, y, z);
      this.scene.add(light);
    }
  }

  show(product) {
    this.hide();
    this.model = createCameraModel(product);
    this.scene.add(this.model);
    const bounds = new T.Box3().setFromObject(this.model);
    const center = bounds.getCenter(new T.Vector3());
    const size = bounds.getSize(new T.Vector3());
    const radius = Math.max(size.x, size.y, size.z);
    this.controls.target.copy(center);
    this.controls.minDistance = radius * 0.95;
    this.controls.maxDistance = radius * 5.3;
    this.controls.autoRotate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.camera.position.copy(center).add(new T.Vector3(0.83, 0.62, 1.88).multiplyScalar(radius));
    this.controls.update(0);
    this.resize();
  }

  hide() {
    if (!this.model) return;
    this.scene.remove(this.model);
    this.model.traverse((part) => part.geometry?.dispose());
    this.model = null;
  }

  resize() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  update(dt) {
    if (!this.model) return;
    this.controls.update(dt);
    this.renderer.render(this.scene, this.camera);
  }
}
