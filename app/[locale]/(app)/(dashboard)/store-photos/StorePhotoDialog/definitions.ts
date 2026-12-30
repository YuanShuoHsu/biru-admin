import { useTranslations } from "next-intl";
import * as z from "zod";

import { catalogMediaDtoTypeValues } from "@/types/api";

import { refineRequiredLocalizedText } from "@/utils/locale";

export const useStorePhotoFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    alt: z
      .record(
        z.string(),
        z
          .string()
          .trim()
          .max(160, {
            error: tValidation("localizedText.maxLength", { max: 160 }),
          }),
      )
      .superRefine(
        refineRequiredLocalizedText(tValidation("localizedText.required")),
      ),
    isActive: z.boolean(),
    media: z
      .array(
        z.object({
          type: z.enum(catalogMediaDtoTypeValues),
          image: z.string(),
          url: z.string().nullable(),
        }),
      )
      .min(1, { error: tValidation("image.notSelected") }),
  });
};

export type StorePhotoForm = z.infer<
  ReturnType<typeof useStorePhotoFormSchema>
>;
