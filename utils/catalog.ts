import { networkErrorMessages } from "@/constants/errors";

import type { Locale } from "@/i18n/routing";

import { cupSizeValues } from "@/types/api";
import type {
  CatalogItem,
  CatalogMediaUpload,
  CatalogMediaValue,
  CupSize,
  DrinkFacts,
  IngredientOrigins,
} from "@/types/catalog";

import { fetcher, fetchOrNetworkError } from "@/utils/fetcher";
import { uploadImage } from "@/utils/images";

type DrinkFactsForm = Record<
  CupSize,
  Record<Exclude<keyof DrinkFacts, "cupSize">, string>
>;

export const isUsableBy =
  (ownerOrganizationId: string | null) =>
  (target: { ownerOrganizationId: string | null }) =>
    target.ownerOrganizationId === null ||
    target.ownerOrganizationId === ownerOrganizationId;

export const toDrinkFactsForm = (drinkFacts: DrinkFacts[] = []) =>
  Object.fromEntries(
    cupSizeValues.map((size) => {
      const facts = drinkFacts.find(({ cupSize }) => cupSize === size);

      return [
        size,
        {
          caffeineMaxMg: String(facts?.caffeineMaxMg ?? ""),
          caloriesMaxKcal: String(facts?.caloriesMaxKcal ?? ""),
          sugarMaxG: String(facts?.sugarMaxG ?? ""),
        },
      ];
    }),
  ) as DrinkFactsForm;

const toFact = (value: string) => (value ? Number(value) : null);

export const toDrinkFacts = (form: DrinkFactsForm): DrinkFacts[] =>
  cupSizeValues.flatMap((cupSize) => {
    const { caffeineMaxMg, caloriesMaxKcal, sugarMaxG } = form[cupSize];

    return caffeineMaxMg || caloriesMaxKcal || sugarMaxG
      ? [
          {
            caffeineMaxMg: toFact(caffeineMaxMg),
            caloriesMaxKcal: toFact(caloriesMaxKcal),
            cupSize,
            sugarMaxG: toFact(sugarMaxG),
          },
        ]
      : [];
  });

export const toIngredientOrigins = ({
  coffee,
  tea,
}: Required<IngredientOrigins>): IngredientOrigins | null =>
  coffee.length || tea.length
    ? { ...(coffee.length && { coffee }), ...(tea.length && { tea }) }
    : null;

export const toCatalogMedia = (
  owner?: Pick<CatalogItem, "imageUrl" | "media">,
): CatalogMediaValue[] =>
  owner?.imageUrl
    ? [
        { type: "image", image: owner.imageUrl, url: null },
        ...owner.media.map(({ imageUrl, type, url }) => ({
          type,
          image: imageUrl,
          url,
        })),
      ]
    : [];

// 第一個是封面，一定是圖片；影片或 3D 模型排到最前面時，用它的預覽圖當封面
export const withCover = (media: CatalogMediaValue[]): CatalogMediaValue[] => {
  const [first] = media;

  return !first || first.type === "image"
    ? media
    : [{ type: "image", image: first.image, url: null }, ...media];
};

export const uploadMediaFile = async (type: "model" | "video", url: string) => {
  if (!url.startsWith("blob:")) return url;

  const file = await (await fetch(url)).blob();
  const upload = await fetcher<CatalogMediaUpload>(
    "/api/catalog/media-uploads",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, size: file.size }),
    },
  );
  const response = await fetchOrNetworkError(upload.uploadUrl, {
    method: "PUT",
    headers: upload.headers,
    body: file,
  });
  if (!response.ok)
    throw new Error(
      networkErrorMessages[document.documentElement.lang as Locale],
    );

  return upload.url;
};

export const uploadCatalogMedia = async (
  kind: "catalogItem" | "catalogModifier",
  media: CatalogMediaValue[],
  savedMedia: CatalogMediaValue[],
) => {
  const [cover, ...rest] = await Promise.all(
    media.map(async ({ image, type, url }, index) => ({
      type,
      image: await uploadImage(
        `/api/images/${index ? "catalogMedia" : kind}`,
        image,
      ),
      url: type === "image" || !url ? null : await uploadMediaFile(type, url),
    })),
  );
  const [savedCover, ...savedRest] = savedMedia;
  const image = cover?.image ?? null;

  return {
    ...(image !== (savedCover?.image ?? null) && { image }),
    ...(JSON.stringify(rest) !== JSON.stringify(savedRest) && { media: rest }),
  };
};
