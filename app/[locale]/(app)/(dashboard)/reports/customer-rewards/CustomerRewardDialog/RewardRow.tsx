import { useTranslations } from "next-intl";
import type { ComponentProps, ReactNode } from "react";

import PrizeFields from "../../PrizeFields";

import { DeleteOutlined } from "@mui/icons-material";
import { IconButton, Stack, Tooltip } from "@mui/material";
import { styled } from "@mui/material/styles";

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

interface RewardRowProps extends ComponentProps<typeof PrizeFields> {
  children: ReactNode;
  onRemove: () => void;
}

const RewardRow = ({
  children,
  coupons,
  errors,
  loading,
  onChange,
  onRemove,
  prize,
}: RewardRowProps) => {
  const tReports = useTranslations("reports");

  return (
    <RowStack direction="row">
      {children}
      <PrizeFields
        coupons={coupons}
        errors={errors}
        loading={loading}
        onChange={onChange}
        prize={prize}
      />
      <Tooltip title={tReports("customerRewards.remove")}>
        <RemoveIconButton color="error" onClick={onRemove} size="small">
          <DeleteOutlined fontSize="small" />
        </RemoveIconButton>
      </Tooltip>
    </RowStack>
  );
};

export default RewardRow;
