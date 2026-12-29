"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useCallback } from "react";

import { DEFAULT_PAGINATION_QUERY } from "@/constants/pagination";

import { usePathname } from "@/i18n/navigation";

import { History } from "@mui/icons-material";
import { IconButton, Tooltip } from "@mui/material";

import { getHref } from "@/utils/href";

interface AuditLogButtonProps {
  resourceId: string;
}

export const useAuditLogAction = () => {
  const pathname = usePathname();

  const searchParams = useSearchParams();
  const organization = searchParams.get("organization");

  const tAudit = useTranslations("audit");

  return useCallback(
    (resourceId: string) => ({
      href: getHref(`${pathname}/${resourceId}/audit-logs`, {
        ...DEFAULT_PAGINATION_QUERY,
        organization,
      }),
      icon: History,
      label: tAudit("title"),
    }),
    [organization, pathname, tAudit],
  );
};

const AuditLogButton = ({ resourceId }: AuditLogButtonProps) => {
  const { href, label } = useAuditLogAction()(resourceId);

  return (
    <Tooltip title={label}>
      <IconButton href={href} size="small">
        <History fontSize="small" />
      </IconButton>
    </Tooltip>
  );
};

export default AuditLogButton;
