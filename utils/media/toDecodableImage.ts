import { MediaError } from "./mediaError";

const canDecode = async (file: Blob) => {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();

    return true;
  } catch {
    return false;
  } finally {
    URL.revokeObjectURL(url);
  }
};

// https://github.com/hoppergee/heic-to
// Safari 能直接讀 HEIC；其他瀏覽器才下載約 3 MB 的解碼器
const decodeHeic = async (file: File) => {
  const { heicTo } = await import("heic-to/csp");
  const type = "image/jpeg";

  return new File(
    [await heicTo({ blob: file, quality: 0.95, type })],
    file.name,
    { type },
  );
};

export const toDecodableImage = async (file: File, type: string) => {
  if (await canDecode(file))
    return file.type ? file : new File([file], file.name, { type });
  if (type !== "image/heic") throw new MediaError("unsupported");

  try {
    return await decodeHeic(file);
  } catch (error) {
    throw new MediaError("unsupported", { cause: error });
  }
};
