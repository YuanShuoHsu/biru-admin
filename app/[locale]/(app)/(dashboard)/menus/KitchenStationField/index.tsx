"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import useSWR from "swr";

import ErrorAlert from "@/components/ErrorAlert";

import { MenuItem, TextField } from "@mui/material";

import type { KitchenStation } from "@/types/orders";

interface KitchenStationFieldProps {
  disabled?: boolean;
  onChange: (kitchenStationId: string | null) => void;
  scope: "item" | "section";
  value: string | null;
}

const KitchenStationField = ({
  disabled,
  onChange,
  scope,
  value,
}: KitchenStationFieldProps) => {
  const organizationSlug = useSearchParams().get("organization");

  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");

  const {
    data: stations,
    error,
    mutate,
  } = useSWR<KitchenStation[]>(
    organizationSlug
      ? `/api/organizations/${organizationSlug}/kitchen-stations`
      : null,
  );

  // 只有一個工作站時每個品項都顯示在它，不需要指定
  if (!stations && error) return <ErrorAlert onRetry={() => mutate()} />;
  if (!stations || stations.length < 2) return null;

  const selected = stations.find(({ id }) => id === value);

  return (
    <TextField
      disabled={disabled}
      fullWidth
      helperText={tMenus(`kitchenStation.${scope}HelperText`)}
      label={`${tMenus("kitchenStation.label")} ${tCommon("optional")}`}
      onChange={(event) => onChange(event.target.value || null)}
      select
      slotProps={{
        inputLabel: { shrink: true },
        select: {
          displayEmpty: true,
          renderValue: () =>
            selected ? (
              selected.name
            ) : (
              <em>{tMenus("kitchenStation.placeholder")}</em>
            ),
        },
      }}
      value={selected ? value : ""}
    >
      <MenuItem value="">
        <em>{tMenus("kitchenStation.placeholder")}</em>
      </MenuItem>
      {stations.map(({ id, name }) => (
        <MenuItem key={id} value={id}>
          {name}
        </MenuItem>
      ))}
    </TextField>
  );
};

export default KitchenStationField;
