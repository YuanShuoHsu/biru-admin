import { useTranslations } from "next-intl";
import * as z from "zod";

const CONTENT_MAX = 4000;
const TITLE_MAX = 100;

export const useAnnouncementFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z
    .object({
      allStores: z.boolean(),
      content: z
        .string()
        .trim()
        .min(1, { error: tValidation("announcementContent.required") })
        .max(CONTENT_MAX, {
          error: tValidation("announcementContent.maxLength", {
            max: CONTENT_MAX,
          }),
        }),
      endsOn: z.string(),
      requestReread: z.boolean(),
      requiresRead: z.boolean(),
      startsOn: z
        .string()
        .min(1, { error: tValidation("announcementStartsOn.required") }),
      teamIds: z.array(z.string()),
      title: z
        .string()
        .trim()
        .min(1, { error: tValidation("announcementTitle.required") })
        .max(TITLE_MAX, {
          error: tValidation("announcementTitle.maxLength", { max: TITLE_MAX }),
        }),
    })
    .superRefine(({ endsOn, requiresRead, startsOn }, ctx) => {
      if (!endsOn && !requiresRead)
        ctx.addIssue({
          code: "custom",
          message: tValidation("announcementEndsOn.required"),
          path: ["endsOn"],
        });

      if (endsOn && startsOn && endsOn < startsOn)
        ctx.addIssue({
          code: "custom",
          message: tValidation("announcementEndsOn.order"),
          path: ["endsOn"],
        });
    });
};

export type AnnouncementForm = z.infer<
  ReturnType<typeof useAnnouncementFormSchema>
>;
