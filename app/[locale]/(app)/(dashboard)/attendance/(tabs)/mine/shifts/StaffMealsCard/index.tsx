"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import useSWR from "swr";
import useSWRMutation from "swr/mutation";

import { Button, Card, CardContent, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { SetMealSignature, StaffBenefits } from "@/types/attendance";

import { attendancePath } from "@/utils/attendance";
import { getErrorMessage } from "@/utils/errors";
import { sendRequest } from "@/utils/fetcher";

const ContentStack = styled(Stack)(({ theme }) => ({
  alignItems: "flex-start",
  gap: theme.spacing(2),
}));

interface StaffMealsCardProps {
  organizationSlug: string;
}

const StaffMealsCard = ({ organizationSlug }: StaffMealsCardProps) => {
  const format = useFormatter();

  const tAttendance = useTranslations("attendance");

  const { data: benefits, mutate } = useSWR<StaffBenefits>(
    attendancePath(organizationSlug, "me", "staff-benefits"),
  );
  const { isMutating, trigger } = useSWRMutation(
    attendancePath(organizationSlug, "me", "meal-signature"),
    sendRequest<StaffBenefits, SetMealSignature>({ method: "PUT" }),
    { onError: () => {} },
  );

  if (!benefits) return null;

  const { drinks, meals, mealSignatureAgreedAt } = benefits;

  const handleSignatureChange = async () => {
    try {
      const updated = await trigger({ agreed: !mealSignatureAgreedAt });
      await mutate(updated, { revalidate: false });
      enqueueSnackbar(
        tAttendance(
          `mine.staffMeals.${updated.mealSignatureAgreedAt ? "agreed" : "withdrawn"}`,
        ),
        { variant: "success" },
      );
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }
  };

  return (
    <Card variant="outlined">
      <CardContent>
        <ContentStack>
          <Typography variant="h6">
            {tAttendance("mine.staffMeals.title")}
          </Typography>
          <Typography>
            {tAttendance("mine.staffMeals.today", {
              drinks: drinks.count,
              meals: meals.count,
            })}
          </Typography>
          <Typography color="textSecondary" variant="body2">
            {mealSignatureAgreedAt
              ? tAttendance("mine.staffMeals.agreedAt", {
                  date: format.dateTime(
                    new Date(mealSignatureAgreedAt),
                    "short",
                  ),
                })
              : tAttendance("mine.staffMeals.hint")}
          </Typography>
          <Button
            loading={isMutating}
            onClick={() => void handleSignatureChange()}
            variant={mealSignatureAgreedAt ? "outlined" : "contained"}
          >
            {tAttendance(
              `mine.staffMeals.${mealSignatureAgreedAt ? "withdraw" : "agree"}`,
            )}
          </Button>
        </ContentStack>
      </CardContent>
    </Card>
  );
};

export default StaffMealsCard;
