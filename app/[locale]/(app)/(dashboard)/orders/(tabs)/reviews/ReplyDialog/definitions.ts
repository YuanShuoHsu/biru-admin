import { useTranslations } from "next-intl";
import * as z from "zod";

const REPLY_MAX_LENGTH = 1000;

export const useReplyFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    reply: z
      .string()
      .trim()
      .min(1, { error: tValidation("reviewReply.required") })
      .max(REPLY_MAX_LENGTH, {
        error: tValidation("reviewReply.maxLength", { max: REPLY_MAX_LENGTH }),
      }),
  });
};

export type ReplyForm = z.infer<ReturnType<typeof useReplyFormSchema>>;
