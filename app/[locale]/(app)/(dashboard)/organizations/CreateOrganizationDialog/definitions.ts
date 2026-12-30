import { useTranslations } from "next-intl";
import * as z from "zod";

export const useCreateOrganizationFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    comingSoon: z.boolean(),
    copyFromOrganizationId: z.string(),
    logo: z.string().trim().optional(),
    name: z
      .string()
      .trim()
      .min(1, { error: tValidation("name.required") }),
    slug: z
      .string()
      .trim()
      .min(1, { error: tValidation("slug.required") })
      .regex(/^[\p{L}\p{M}\p{N}_-]*$/u, { error: tValidation("slug.format") })
      .regex(/[a-zA-Z]/, { error: tValidation("slug.letter") }),
  });
};

export type CreateOrganizationForm = z.infer<
  ReturnType<typeof useCreateOrganizationFormSchema>
>;
