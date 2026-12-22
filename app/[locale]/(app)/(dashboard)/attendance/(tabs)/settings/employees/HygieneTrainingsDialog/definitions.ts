import { useTranslations } from "next-intl";
import * as z from "zod";

import { hygieneTrainingCategoryValues } from "@/types/api";

export const TRAINING_HOURS_STEP = 0.5;
export const MAX_TRAINING_HOURS = 24;

export const useHygieneTrainingFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    category: z.enum(hygieneTrainingCategoryValues, {
      error: tValidation("trainingCategory.required"),
    }),
    course: z
      .string()
      .trim()
      .min(1, { error: tValidation("trainingCourse.required") }),
    hours: z
      .number({ error: tValidation("trainingHours.required") })
      .min(TRAINING_HOURS_STEP, {
        error: tValidation("trainingHours.required"),
      })
      .max(MAX_TRAINING_HOURS, { error: tValidation("trainingHours.step") })
      .multipleOf(TRAINING_HOURS_STEP, {
        error: tValidation("trainingHours.step"),
      }),
    provider: z
      .string()
      .trim()
      .min(1, { error: tValidation("trainingProvider.required") }),
    trainedOn: z.string().min(1, { error: tValidation("trainedOn.required") }),
  });
};

export type HygieneTrainingForm = z.input<
  ReturnType<typeof useHygieneTrainingFormSchema>
>;
