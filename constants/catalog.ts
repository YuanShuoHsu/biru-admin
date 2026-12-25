import type { CupSize } from "@/types/catalog";

export const DEFAULT_CUP_SIZE: CupSize = "12oz";

export const CATALOG_ITEM_DESCRIPTION_MAX_LENGTH = 500;

export const MAX_CATALOG_MEDIA = 10;

export const MEGABYTE = 1024 * 1024;

// 後端與儲存空間用同樣的上限
export const MAX_VIDEO_BYTES = 20 * MEGABYTE;
export const MAX_MODEL_BYTES = 10 * MEGABYTE;
export const MAX_VIDEO_SOURCE_BYTES = 500 * MEGABYTE;
export const MAX_VIDEO_SECONDS = 15;

// HEIC 只列副檔名：Safari 17 起 accept 有 image/heic 時，可能把選到的 JPEG 轉成 HEIC
export const PREVIEW_IMAGE_ACCEPT =
  "image/png,image/jpeg,image/webp,image/avif,.heic,.heif";
export const CATALOG_MEDIA_ACCEPT = `${PREVIEW_IMAGE_ACCEPT},image/gif,video/mp4,video/quicktime,.mov,.glb`;

export const DRINK_FACT_FIELDS = [
  "sugarMaxG",
  "caloriesMaxKcal",
  "caffeineMaxMg",
] as const;

export const DRINK_ORIGIN_FIELDS = ["tea", "coffee"] as const;
