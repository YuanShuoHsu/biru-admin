import {
  Box3,
  Sphere,
  Vector3,
  PMREMGenerator,
  type Object3D,
  type Scene,
  type WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export const MODEL_FOV = 30;

const ELEVATION = Math.PI / 6;
const VIEW_DIRECTION = new Vector3(0, Math.sin(ELEVATION), Math.cos(ELEVATION));

// https://threejs.org/docs/#api/en/extras/PMREMGenerator
// 環境光由程式產生，drei Environment 的預設要從外部下載 HDR
export const lightScene = (renderer: WebGLRenderer, scene: Scene) => {
  const generator = new PMREMGenerator(renderer);
  scene.environment = generator.fromScene(new RoomEnvironment(), 0.04).texture;
  generator.dispose();
};

// Blender 的正面（-Y）匯出後朝 +Z；從正面斜上方看，整個模型落在畫面中央的正方形內，裁成小圖也不會切到
export const frameModel = (model: Object3D) => {
  const { center, radius } = new Box3()
    .setFromObject(model)
    .getBoundingSphere(new Sphere());
  const distance = radius / Math.sin((MODEL_FOV * Math.PI) / 360);

  return {
    center,
    distance,
    position: center.clone().addScaledVector(VIEW_DIRECTION, distance),
  };
};
