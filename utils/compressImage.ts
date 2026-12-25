import imageCompression, { type Options } from "browser-image-compression";

const COMPRESSION_OPTIONS: Options = {
  maxSizeMB: 0.1,
  maxWidthOrHeight: 512,
  fileType: "image/webp",
  initialQuality: 0.8,
  useWebWorker: true,
};

const HIGH_QUALITY_COMPRESSION_OPTIONS: Options = {
  maxSizeMB: 0.4,
  maxWidthOrHeight: 1920,
  fileType: "image/webp",
  initialQuality: 0.8,
  useWebWorker: true,
};

const COMPRESSION_TIMEOUT_MS = 30_000;

const PHOTO_TYPES = ["image/heic", "image/heif", "image/jpeg"];

// https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toDataURL
// Safari 不能輸出 WebP，會默默改成 PNG，照片要縮得很小才壓得進大小上限
const canEncodeWebp = () =>
  document
    .createElement("canvas")
    .toDataURL("image/webp")
    .startsWith("data:image/webp");

export const compressImage = async (
  file: File,
  { highQuality = false }: { highQuality?: boolean } = {},
) =>
  imageCompression.getDataUrlFromFile(
    await imageCompression(file, {
      ...(highQuality ? HIGH_QUALITY_COMPRESSION_OPTIONS : COMPRESSION_OPTIONS),
      ...(PHOTO_TYPES.includes(file.type) &&
        !canEncodeWebp() && { fileType: "image/jpeg" }),
      signal: AbortSignal.timeout(COMPRESSION_TIMEOUT_MS),
    }),
  );
