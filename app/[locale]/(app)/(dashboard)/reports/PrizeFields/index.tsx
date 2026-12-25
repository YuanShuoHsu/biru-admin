import { useTranslations } from "next-intl";
import type { FieldError } from "react-hook-form";

import { POINTS_MAX, type PrizeValues } from "./definitions";

import NumberField from "@/components/NumberField";

import { MenuItem, TextField } from "@mui/material";

import { customerRewardTypeValues } from "@/types/api";

interface PrizeFieldsProps {
  coupons: { code: string; id: string }[];
  errors?: { couponId?: FieldError; points?: FieldError };
  loading: boolean;
  onChange: (prize: Partial<PrizeValues>) => void;
  prize: PrizeValues;
  typeLabel?: string;
}

const PrizeFields = ({
  coupons,
  errors,
  loading,
  onChange,
  prize: { couponId, points, type },
  typeLabel,
}: PrizeFieldsProps) => {
  const tReports = useTranslations("reports");

  return (
    <>
      <TextField
        label={typeLabel ?? tReports("customerRewards.type.label")}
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
    </>
  );
};

export default PrizeFields;
