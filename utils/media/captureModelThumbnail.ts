// https://threejs.org/docs/#examples/en/loaders/GLTFLoader

import {
  ACESFilmicToneMapping,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

import { canvasToFile } from "./canvasToFile";
import { MediaError } from "./mediaError";
import { frameModel, lightScene, MODEL_FOV } from "./modelScene";

const WIDTH = 1920;
const HEIGHT = 1080;

export const captureModelThumbnail = async (file: Blob) => {
  const { scene: model } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(await file.arrayBuffer(), "")
    .catch((error: unknown) => {
      throw new MediaError("modelInvalid", { cause: error });
    });
  const renderer = new WebGLRenderer({ alpha: true, antialias: true });

  try {
    renderer.setSize(WIDTH, HEIGHT, false);
    renderer.toneMapping = ACESFilmicToneMapping;

    const scene = new Scene().add(model);
    lightScene(renderer, scene);

    const { center, distance, position } = frameModel(model);
    const camera = new PerspectiveCamera(
      MODEL_FOV,
      WIDTH / HEIGHT,
      distance / 100,
      distance * 10,
    );
    camera.position.copy(position);
    camera.lookAt(center);
    renderer.render(scene, camera);

    return await canvasToFile(renderer.domElement);
  } finally {
    renderer.dispose();
    renderer.forceContextLoss();
  }
};
