import { cupSizeValues } from "@/types/api";
import type {
  CatalogItem,
  CupSize,
  DrinkFacts,
  IngredientOrigins,
} from "@/types/catalog";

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

export const toCatalogImages = (
  owner?: Pick<CatalogItem, "imageUrl" | "media">,
) =>
  owner?.imageUrl
    ? [owner.imageUrl, ...owner.media.map(({ imageUrl }) => imageUrl)]
    : [];

export const uploadCatalogImages = async (
  kind: "catalogItem" | "catalogModifier",
  images: string[],
  savedImages: string[],
) => {
  const [image = null, ...media] = await Promise.all(
    images.map((src, index) =>
      uploadImage(`/api/images/${index ? "catalogMedia" : kind}`, src),
    ),
  );
  const [savedImage = null, ...savedMedia] = savedImages;

  return {
    ...(image !== savedImage && { image }),
    ...(JSON.stringify(media) !== JSON.stringify(savedMedia) && {
      media: media.map((image) => ({ image })),
    }),
  };
};
