"use client";

import { useLocale } from "next-intl";
import type { ReactNode } from "react";

import { PictureAsPdf } from "@mui/icons-material";
import { Button } from "@mui/material";

interface RecipePdfButtonProps {
  children: ReactNode;
  path: string;
}

const RecipePdfButton = ({ children, path }: RecipePdfButtonProps) => {
  const locale = useLocale();

  return (
    <Button
      href={`${process.env.NEXT_PUBLIC_NEST_URL}${path}?lang=${locale}`}
      rel="noopener"
      size="small"
      startIcon={<PictureAsPdf />}
      target="_blank"
      variant="outlined"
    >
      {children}
    </Button>
  );
};

export default RecipePdfButton;
