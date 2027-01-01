import { useTranslations } from "next-intl";
import * as z from "zod";

import type { AttendanceLeaveType } from "@/types/attendance";

import { isChildLeave } from "@/utils/attendance";

export const useLeaveCaseFormSchema = (leaveTypes: AttendanceLeaveType[]) => {
  const tValidation = useTranslations("validation");

  return z
    .object({
      childId: z.string(),
      earlyParentalAgreed: z.boolean(),
      employeeId: z
        .string()
        .min(1, { error: tValidation("employee.notSelected") }),
      endsAt: z.string(),
      eventDate: z.string(),
      extensionAgreed: z.boolean(),
      leaveTypeId: z
        .string()
        .min(1, { error: tValidation("leaveType.notSelected") }),
      reason: z
        .string()
        .trim()
        .min(1, { error: tValidation("reason.required") }),
      reference: z.string().trim(),
      startsAt: z.string().min(1, { error: tValidation("startsAt.required") }),
    })
    .superRefine((data, ctx) => {
      const leaveType = leaveTypes.find(({ id }) => id === data.leaveTypeId);
      const isChild = isChildLeave(leaveType?.statutoryKind);

      if (
        !leaveType?.fixedCalendarDays &&
        leaveType?.statutoryKind !== "childcare"
      ) {
        if (!data.endsAt)
          ctx.addIssue({
            code: "custom",
            message: tValidation("endsAt.required"),
            path: ["endsAt"],
          });
        else if (new Date(data.endsAt) <= new Date(data.startsAt))
          ctx.addIssue({
            code: "custom",
            message: tValidation("endsAt.afterStartsAt"),
            path: ["endsAt"],
          });
      }

      if (!isChild && !data.reference)
        ctx.addIssue({
          code: "custom",
          message: tValidation("caseReference.required"),
          path: ["reference"],
        });

      if (isChild && !data.childId)
        ctx.addIssue({
          code: "custom",
          message: tValidation("parentalChild.notSelected"),
          path: ["childId"],
        });

      if (!isChild && !data.eventDate)
        ctx.addIssue({
          code: "custom",
          message: tValidation("eventDate.required"),
          path: ["eventDate"],
        });
    });
};

export type LeaveCaseForm = z.infer<ReturnType<typeof useLeaveCaseFormSchema>>;
