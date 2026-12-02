import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils, type VRM } from "@pixiv/three-vrm";
import {
  VRMAnimationLoaderPlugin,
  createVRMAnimationClip,
} from "@pixiv/three-vrm-animation";

import type { AvatarAdapter, Emotion } from "../types";

const MODEL_URL = import.meta.env.VITE_VRM_MODEL_URL ?? "/models/vrm/avatar.vrm";
const ANIMATION_URL =
  import.meta.env.VITE_VRMA_ANIMATION_URL ?? "/animations/idle_loop.vrma";

export class VRMAdapter implements AvatarAdapter {
  private container: HTMLElement | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private controls: OrbitControls | null = null;
  private vrm: VRM | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private previousEmotion: Emotion = "neutral";

  async initialize(container: HTMLElement): Promise<void> {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.classList.add("avatar-canvas");
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
    this.camera.position.set(0, 1.35, 3.2);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.target.set(0, 1.15, 0);
    this.controls.minDistance = 1.5;
    this.controls.maxDistance = 5;

    this.scene.add(new THREE.HemisphereLight(0xdde7ff, 0x1b1730, 2.2));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.6);
    keyLight.position.set(1.5, 2.5, 2);
    this.scene.add(keyLight);

    const loader = new GLTFLoader();
    loader.register((parser) => new VRMLoaderPlugin(parser));
    loader.register((parser) => new VRMAnimationLoaderPlugin(parser));

    const gltf = await loader.loadAsync(MODEL_URL);
    this.vrm = gltf.userData.vrm as VRM;
    VRMUtils.removeUnnecessaryVertices(this.vrm.scene);
    VRMUtils.removeUnnecessaryJoints(this.vrm.scene);
    this.vrm.scene.traverse((object) => {
      object.frustumCulled = false;
    });
    this.scene.add(this.vrm.scene);

    try {
      const response = await fetch(ANIMATION_URL, { method: "HEAD" });
      if (response.ok) {
        const animationGltf = await loader.loadAsync(ANIMATION_URL);
        const animation = animationGltf.userData.vrmAnimations?.[0];
        if (animation) {
          this.mixer = new THREE.AnimationMixer(this.vrm.scene);
          this.mixer.clipAction(createVRMAnimationClip(animation, this.vrm)).play();
        }
      }
    } catch {
      // 待機動畫為選用資產，缺少時仍可顯示模型。
    }

    this.resize();
  }

  setEmotion(emotion: Emotion): void {
    const manager = this.vrm?.expressionManager;
    if (!manager) return;
    if (this.previousEmotion !== "neutral") manager.setValue(this.previousEmotion, 0);
    if (emotion !== "neutral") manager.setValue(emotion, 1);
    this.previousEmotion = emotion;
  }

  setMouthOpen(value: number): void {
    this.vrm?.expressionManager?.setValue("aa", Math.min(1, Math.max(0, value)));
  }

  update(deltaSeconds: number): void {
    if (!this.renderer || !this.scene || !this.camera) return;
    this.controls?.update();
    this.mixer?.update(deltaSeconds);
    this.vrm?.update(deltaSeconds);
    this.renderer.render(this.scene, this.camera);
  }

  resize(): void {
    if (!this.renderer || !this.camera || !this.container) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  setActive(active: boolean): void {
    if (this.renderer) this.renderer.domElement.style.display = active ? "block" : "none";
    if (this.controls) this.controls.enabled = active;
  }

  dispose(): void {
    this.controls?.dispose();
    this.mixer?.stopAllAction();
    this.vrm?.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry?.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => material.dispose());
    });
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
    this.container = null;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.controls = null;
    this.vrm = null;
    this.mixer = null;
  }
}
