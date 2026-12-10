import type { ImageUploadResponse } from "@/types/images";

import { fetcher } from "@/utils/fetcher";

const DATA_URL_PATTERN = /^data:([^;,]+);base64,/;

export const uploadImage = async (path: string, src: string) => {
  const match = DATA_URL_PATTERN.exec(src);
  if (!match) return src;

  const bytes = Uint8Array.from(atob(src.slice(match[0].length)), (character) =>
    character.charCodeAt(0),
  );
  const body = new FormData();
  body.append("file", new Blob([bytes], { type: match[1] }));

  const { url } = await fetcher<ImageUploadResponse>(path, {
    method: "POST",
    body,
  });

  return url;
};
