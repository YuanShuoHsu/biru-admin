"use client";

import { useTranslations } from "next-intl";
import useSWR from "swr";

import ErrorAlert from "@/components/ErrorAlert";

import { styled } from "@mui/material/styles";

import type { OrderLabelPreview as OrderLabelPreviewResponse } from "@/types/organizations";

const PreviewImage = styled("img")(({ theme }) => ({
  maxWidth: "100%",
  height: "auto",
  alignSelf: "flex-start",
  border: `1px solid ${theme.vars.palette.divider}`,
  borderRadius: theme.shape.borderRadius,
}));

interface OrderLabelPreviewProps {
  heightMm: number;
  settingUrl: string;
  widthMm: number;
}

const OrderLabelPreview = ({
  heightMm,
  settingUrl,
  widthMm,
}: OrderLabelPreviewProps) => {
  const tOrganizations = useTranslations("organizations");

  const { data, error, mutate } = useSWR<OrderLabelPreviewResponse>(
    `${settingUrl}/preview?${new URLSearchParams({ heightMm: String(heightMm), widthMm: String(widthMm) })}`,
    { keepPreviousData: true },
  );

  if (!data) return error && <ErrorAlert onRetry={() => mutate()} />;

  return (
    <PreviewImage
      alt={tOrganizations("inStore.orderLabel.previewAlt")}
      src={data.image}
    />
  );
};

export default OrderLabelPreview;
