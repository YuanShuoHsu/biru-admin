import { useTranslations } from "next-intl";
import * as z from "zod";

const CONTENT_MAX = 5000;
const TITLE_MAX = 100;

export const useHandbookSectionFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    content: z
      .string()
      .trim()
      .min(1, { error: tValidation("handbookSectionContent.required") })
      .max(CONTENT_MAX, {
        error: tValidation("handbookSectionContent.maxLength", {
          max: CONTENT_MAX,
        }),
      }),
    title: z
      .string()
      .trim()
      .min(1, { error: tValidation("handbookSectionTitle.required") })
      .max(TITLE_MAX, {
        error: tValidation("handbookSectionTitle.maxLength", {
          max: TITLE_MAX,
        }),
      }),
  });
};

export type HandbookSectionForm = z.infer<
  ReturnType<typeof useHandbookSectionFormSchema>
>;
