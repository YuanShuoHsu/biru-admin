"use client";

import { useTranslations } from "next-intl";

import { Close } from "@mui/icons-material";
import {
  Box,
  IconButton,
  Paper,
  type PaperProps,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledPaper = styled(Paper)(({ theme }) => ({
  padding: theme.spacing(1.5, 1, 1.5, 1.375),
  width: "100%",
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1.5),

  [theme.breakpoints.up("sm")]: {
    maxWidth: theme.breakpoints.values.sm,
    width: "auto",
  },
}));

const IconBox = styled(Box)(({ theme }) => ({
  flexShrink: 0,
  width: theme.spacing(5),
  height: theme.spacing(5),
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  borderRadius: "50%",
  color: theme.vars.palette.primary.main,
  backgroundColor: `color-mix(in srgb, ${theme.vars.palette.primary.main} 16%, transparent)`,
}));

const TextStack = styled(Stack)({
  flex: 1,
  minWidth: 0,
});

const TitleTypography = styled(Typography)({
  fontWeight: "bold",
});

export const HintInlineIcon = styled("span")({
  display: "inline-flex",
  verticalAlign: "text-bottom",
});

interface HintCardProps extends Omit<PaperProps, "title"> {
  icon: React.ReactNode;
  onClose: () => void;
  title: string;
}

const HintCard = ({
  children,
  icon,
  onClose,
  title,
  ...props
}: HintCardProps) => {
  const tDialog = useTranslations("dialog");

  return (
    <StyledPaper elevation={6} role="status" {...props}>
      <IconBox>{icon}</IconBox>
      <TextStack>
        <TitleTypography variant="body2">{title}</TitleTypography>
        <Typography color="textSecondary" variant="body2">
          {children}
        </Typography>
      </TextStack>
      <IconButton aria-label={tDialog("close")} onClick={onClose} size="small">
        <Close fontSize="small" />
      </IconButton>
    </StyledPaper>
  );
};

export default HintCard;
