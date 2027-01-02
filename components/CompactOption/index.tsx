// https://v7.mui.com/joy-ui/react-radio-button/#segmented-controls

import {
  FormControlLabel,
  type FormControlLabelProps,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

export const CompactOptionsStack = styled(Stack)(({ theme }) => ({
  flexDirection: "row",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const StyledFormControlLabel = styled(FormControlLabel)(({ theme }) => ({
  position: "relative",
  maxWidth: "100%",
  minWidth: theme.spacing(7),
  minHeight: theme.spacing(5.5),
  justifyContent: "center",
  margin: 0,
  padding: theme.spacing(0.5, 1.5),
  border: `1px solid ${theme.vars.palette.divider}`,
  borderRadius: theme.shape.borderRadius,
  backgroundColor: `var(--Input-background, ${theme.vars.palette.background.default})`,

  "&:has(input:checked)": {
    borderColor: theme.vars.palette.primary.main,
    backgroundColor: `rgba(${theme.vars.palette.primary.mainChannel} / ${theme.vars.palette.action.selectedOpacity})`,
    boxShadow: `inset 0 0 0 1px ${theme.vars.palette.primary.main}`,
  },

  "&:has(input:focus-visible)": {
    outline: `2px solid ${theme.vars.palette.primary.main}`,
    outlineOffset: 2,
  },

  // 選項的 input 蓋滿整顆按鈕，圖示不顯示
  "& .MuiButtonBase-root": {
    position: "static",
    padding: 0,

    "& .MuiSvgIcon-root": {
      display: "none",
    },
  },
}));

const LabelStack = styled(Stack)({
  alignItems: "center",
  textAlign: "center",
});

const LabelTypography = styled(Typography)({
  overflowWrap: "anywhere",
});

interface CompactOptionProps
  extends Pick<FormControlLabelProps, "control" | "disabled" | "value"> {
  disabledReason?: string;
  label: string;
  secondary?: string;
}

const CompactOption = ({
  disabledReason,
  label,
  secondary,
  ...props
}: CompactOptionProps) => {
  const hint = disabledReason || secondary;

  return (
    <StyledFormControlLabel
      {...props}
      label={
        <LabelStack>
          <LabelTypography variant="body2">{label}</LabelTypography>
          {hint && (
            <Typography color="textSecondary" variant="caption">
              {hint}
            </Typography>
          )}
        </LabelStack>
      }
    />
  );
};

export default CompactOption;
