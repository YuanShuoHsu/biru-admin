import { useTranslations } from "next-intl";
import * as z from "zod";

export const useHealthCheckFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    checkedOn: z.string().min(1, { error: tValidation("checkedOn.required") }),
  });
};

export type HealthCheckForm = z.infer<
  ReturnType<typeof useHealthCheckFormSchema>
>;
