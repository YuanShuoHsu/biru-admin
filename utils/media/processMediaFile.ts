import { MAX_MODEL_BYTES } from "@/constants/catalog";

import type { CatalogMediaValue } from "@/types/catalog";

import { compressImage } from "@/utils/compressImage";

import { MediaError } from "./mediaError";
import { toDecodableImage } from "./toDecodableImage";

interface ProcessOptions {
  fallbackImage?: string;
  onProgress: (progress: number) => void;
  signal: AbortSignal;
}

// 有些瀏覽器對 .glb、.heic 回報的 File.type 是空字串
const TYPES_BY_EXTENSION: Record<string, string> = {
  avif: "image/avif",
  dng: "image/x-adobe-dng",
  gif: "image/gif",
  glb: "model/gltf-binary",
  heic: "image/heic",
  heif: "image/heic",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  mov: "video/quicktime",
  mp4: "video/mp4",
  png: "image/png",
  webp: "image/webp",
};

const typeOf = ({ name, type }: File) =>
  TYPES_BY_EXTENSION[name.split(".").at(-1)?.toLowerCase() ?? ""] ?? type;

const toImage = async (file: File): Promise<CatalogMediaValue> => ({
  type: "image",
  image: await compressImage(file, { highQuality: true }),
  url: null,
});

const toMedia = (
  type: "model" | "video",
  file: Blob,
  image: string,
): CatalogMediaValue => ({ type, image, url: URL.createObjectURL(file) });

const toThumbnail = (file: File) => compressImage(file, { highQuality: true });

// https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#binary-header
const processModel = async (file: File, fallbackImage?: string) => {
  if (file.size > MAX_MODEL_BYTES) throw new MediaError("modelTooLarge");
  if ((await file.slice(0, 4).text()) !== "glTF")
    throw new MediaError("modelInvalid");

  const { captureModelThumbnail } = await import("./captureModelThumbnail");
  const model = new Blob([file], { type: "model/gltf-binary" });

  try {
    const thumbnail = await captureModelThumbnail(model);

    return toMedia("model", model, await toThumbnail(thumbnail));
  } catch (error) {
    if (error instanceof MediaError) throw error;
    // 這台裝置不能畫 3D 時，先用封面當預覽圖
    if (!fallbackImage) throw new MediaError("thumbnail", { cause: error });

    return toMedia("model", model, fallbackImage);
  }
};

export const processMediaFile = async (
  file: File,
  options: ProcessOptions,
): Promise<CatalogMediaValue> => {
  const type = typeOf(file);
  switch (type) {
    case "model/gltf-binary":
      return processModel(file, options.fallbackImage);
    case "image/x-adobe-dng":
      throw new MediaError("proRaw");
    case "video/mp4":
    case "video/quicktime": {
      const { convertVideo } = await import("./convertVideo");
      const video = await convertVideo(file, options);

      return toMedia("video", video.file, await toThumbnail(video.thumbnail));
    }
    case "image/gif": {
      const { convertGif, isAnimatedGif } = await import("./convertVideo");
      if (!(await isAnimatedGif(file))) return toImage(file);

      const video = await convertGif(file, options);

      return toMedia("video", video.file, await toThumbnail(video.thumbnail));
    }
    case "image/avif":
    case "image/heic":
    case "image/jpeg":
    case "image/png":
    case "image/webp":
      return toImage(await toDecodableImage(file, type));
    default:
      throw new MediaError("unsupported");
  }
};

export const processPreviewImage = async (file: File) => {
  const type = typeOf(file);
  if (type === "image/x-adobe-dng") throw new MediaError("proRaw");
  if (!type.startsWith("image/")) throw new MediaError("unsupported");

  return (await toImage(await toDecodableImage(file, type))).image;
};
