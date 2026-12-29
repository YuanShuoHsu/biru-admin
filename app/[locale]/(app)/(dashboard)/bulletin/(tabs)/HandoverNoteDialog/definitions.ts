import { useTranslations } from "next-intl";
import * as z from "zod";

export const CONTENT_MAX = 500;

export const useHandoverNoteFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    content: z
      .string()
      .trim()
      .min(1, { error: tValidation("handoverNoteContent.required") })
      .max(CONTENT_MAX, {
        error: tValidation("handoverNoteContent.maxLength", {
          max: CONTENT_MAX,
        }),
      }),
  });
};

export type HandoverNoteForm = z.infer<
  ReturnType<typeof useHandoverNoteFormSchema>
>;
