import type { components } from "@/types/api";
import type { CatalogMediaValue } from "@/types/catalog";

import { uploadMediaFile } from "@/utils/catalog";
import { uploadImage } from "@/utils/images";

type SingleMediaOwner = Pick<
  components["schemas"]["BannerResponseDto"],
  "imageUrl" | "mediaType" | "mediaUrl"
>;

export const toSingleMedia = (
  owner: SingleMediaOwner | null,
): CatalogMediaValue[] =>
  owner?.imageUrl
    ? [{ type: owner.mediaType, image: owner.imageUrl, url: owner.mediaUrl }]
    : [];

export const uploadSingleMedia = async (
  kind: "banner" | "storePhoto",
  [{ image, type, url }]: CatalogMediaValue[],
  saved: SingleMediaOwner | null,
) => ({
  ...(image !== saved?.imageUrl && {
    image: await uploadImage(`/api/images/${kind}`, image),
  }),
  ...((type !== (saved?.mediaType ?? "image") ||
    url !== (saved?.mediaUrl ?? null)) && {
    mediaType: type,
    mediaUrl:
      type === "image" || !url ? null : await uploadMediaFile(type, url),
  }),
});
