"use client";

import { useTranslations } from "next-intl";

import { query } from "@/constants/query";

import { KeyboardArrowLeft } from "@mui/icons-material";
import { Button } from "@mui/material";

import { getHref } from "@/utils/href";
import { goToPreviousPage } from "@/utils/navigationHistory";

interface BackButtonProps {
  back: string;
  redirectTo?: string;
}

const BackButton = ({ back, redirectTo }: BackButtonProps) => {
  const tCompany = useTranslations("company");

  const backHref = getHref(back, {
    [query.redirectTo]: redirectTo,
  });

  const handleClick = (event: React.MouseEvent) => {
    if (goToPreviousPage()) event.preventDefault();
  };

  return (
    <Button
      href={backHref}
      onClick={handleClick}
      size="small"
      startIcon={<KeyboardArrowLeft fontSize="small" />}
      variant="outlined"
    >
      {tCompany("legal.back")}
    </Button>
  );
};

export default BackButton;
