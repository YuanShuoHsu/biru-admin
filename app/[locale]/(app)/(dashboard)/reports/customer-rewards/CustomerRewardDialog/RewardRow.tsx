import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { FieldError } from "react-hook-form";

import { type CustomerRewardForm, POINTS_MAX } from "./definitions";

import NumberField from "@/components/NumberField";

import { DeleteOutlined } from "@mui/icons-material";
import { IconButton, MenuItem, Stack, TextField, Tooltip } from "@mui/material";
import { styled } from "@mui/material/styles";

import { customerRewardTypeValues } from "@/types/api";

const RowStack = styled(Stack)(({ theme }) => ({
  alignItems: "flex-start",
  flexWrap: "wrap",
  gap: theme.spacing(1),

  "& > .MuiFormControl-root": {
    flex: 1,
    minWidth: theme.spacing(16),
  },
}));

const RemoveIconButton = styled(IconButton)(({ theme }) => ({
  marginTop: theme.spacing(1),
}));

export type PrizeValues = Pick<
  CustomerRewardForm["milestoneRewards"][number],
  "couponId" | "points" | "type"
>;

interface RewardRowProps {
  children: ReactNode;
  coupons: { code: string; id: string }[];
  errors?: { couponId?: FieldError; points?: FieldError };
  loading: boolean;
  onChange: (prize: Partial<PrizeValues>) => void;
  onRemove: () => void;
  prize: PrizeValues;
}

const RewardRow = ({
  children,
  coupons,
  errors,
  loading,
  onChange,
  onRemove,
  prize: { couponId, points, type },
}: RewardRowProps) => {
  const tReports = useTranslations("reports");

  return (
    <RowStack direction="row">
      {children}
      <TextField
        label={tReports("customerRewards.type.label")}
        onChange={({ target }) =>
          onChange({ type: target.value as PrizeValues["type"] })
        }
        select
        value={type}
      >
        {customerRewardTypeValues.map((value) => (
          <MenuItem key={value} value={value}>
            {tReports(`customerRewards.type.${value}`)}
          </MenuItem>
        ))}
      </TextField>
      {type === "points" ? (
        <NumberField
          error={!!errors?.points}
          helperText={errors?.points?.message}
          label={tReports("customerRewards.points.label")}
          max={POINTS_MAX}
          min={1}
          onValueChange={(value) => onChange({ points: value })}
          required
          value={points}
        />
      ) : (
        <TextField
          disabled={loading}
          error={!!errors?.couponId}
          helperText={
            errors?.couponId?.message ??
            (!loading && !coupons.length
              ? tReports("customerRewards.noCoupons")
              : undefined)
          }
          label={tReports("customerRewards.type.coupon")}
          onChange={({ target }) => onChange({ couponId: target.value })}
          required
          select
          value={coupons.some(({ id }) => id === couponId) ? couponId : ""}
        >
          {coupons.map(({ code, id }) => (
            <MenuItem key={id} value={id}>
              {code}
            </MenuItem>
          ))}
        </TextField>
      )}
      <Tooltip title={tReports("customerRewards.remove")}>
        <RemoveIconButton color="error" onClick={onRemove} size="small">
          <DeleteOutlined fontSize="small" />
        </RemoveIconButton>
      </Tooltip>
    </RowStack>
  );
};

export default RewardRow;
