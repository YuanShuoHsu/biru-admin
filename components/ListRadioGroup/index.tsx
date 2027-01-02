// https://mui.com/material-ui/react-radio-button/#show-error
// https://v7.mui.com/joy-ui/react-radio-button/#ExamplePaymentChannels.tsx
// https://v7.mui.com/joy-ui/react-radio-button/#RadioPositionEnd.tsx

"use client";

import { Fragment, useId } from "react";

import CompactOption, { CompactOptionsStack } from "@/components/CompactOption";

import {
  Chip,
  Divider,
  FormControl,
  FormControlLabel,
  FormHelperText,
  FormLabel,
  Paper,
  Radio,
  RadioGroup,
  Stack,
  Typography,
  chipClasses,
  type FormHelperTextProps,
  type RadioGroupProps,
} from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledFormControl = styled(FormControl)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const StyledFormLabel = styled(FormLabel)(({ theme }) => ({
  ...theme.typography.subtitle2,
  fontWeight: "bold",
}));

const OptionsPaper = styled(Paper)(({ theme }) => ({
  backgroundColor: `var(--Input-background, ${theme.vars.palette.background.default})`,
}));

const StyledFormControlLabel = styled(FormControlLabel)(({ theme }) => ({
  margin: 0,
  padding: theme.spacing(1, 2),
  flexDirection: "row-reverse",
  justifyContent: "space-between",
}));

const LabelTypography = styled(Typography)({
  overflowWrap: "anywhere",
});

// https://mui.com/material-ui/react-chip/#multiline-chip
const ReasonChip = styled(Chip)({
  height: "auto",

  [`& .${chipClasses.label}`]: {
    display: "block",
    whiteSpace: "normal",
  },
});

const OptionTextStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(0.5, 2),
}));

const OptionLabelStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(2),
}));

interface ListRadioGroupOption {
  children?: React.ReactNode;
  disabled?: boolean;
  disabledReason?: string;
  icon?: React.ReactNode;
  label: string;
  secondary?: string;
  value: string;
}

interface ListRadioGroupProps {
  // 選項排成並排的小按鈕，不顯示 icon 和 children
  compact?: boolean;
  error?: FormHelperTextProps["error"];
  helperText?: FormHelperTextProps["children"];
  inputRef?: React.Ref<HTMLInputElement>;
  label: string;
  onChange?: RadioGroupProps["onChange"];
  options: ListRadioGroupOption[];
  required?: boolean;
  value: string;
}

const ListRadioGroup = ({
  compact = false,
  error,
  helperText,
  inputRef,
  label,
  onChange,
  options,
  required,
  value,
}: ListRadioGroupProps) => {
  const id = useId();
  const labelId = `${id}-label`;
  const helperTextId = `${id}-helper-text`;
  const firstEnabledValue = options.find(({ disabled }) => !disabled)?.value;

  const groupProps = {
    "aria-describedby": helperText ? helperTextId : undefined,
    "aria-labelledby": labelId,
    onChange,
    value,
  };

  const renderRadio = (optionValue: string) => (
    <Radio
      disableRipple={compact}
      size="small"
      slotProps={{
        input: {
          ref: optionValue === firstEnabledValue ? inputRef : undefined,
        },
      }}
    />
  );

  return (
    <StyledFormControl
      error={error}
      fullWidth
      required={required}
      variant="standard"
    >
      <StyledFormLabel focused={false} id={labelId}>
        {label}
      </StyledFormLabel>
      {helperText && (
        <FormHelperText id={helperTextId}>{helperText}</FormHelperText>
      )}
      {compact ? (
        <RadioGroup {...groupProps}>
          <CompactOptionsStack>
            {options.map(({ value: optionValue, ...option }) => (
              <CompactOption
                control={renderRadio(optionValue)}
                disabled={option.disabled}
                disabledReason={option.disabledReason}
                key={optionValue}
                label={option.label}
                secondary={option.secondary}
                value={optionValue}
              />
            ))}
          </CompactOptionsStack>
        </RadioGroup>
      ) : (
        <OptionsPaper variant="outlined">
          <RadioGroup {...groupProps}>
            {options.map(
              (
                {
                  children,
                  disabled,
                  disabledReason,
                  icon,
                  label,
                  secondary,
                  value: optionValue,
                },
                index,
              ) => (
                <Fragment key={optionValue}>
                  {index !== 0 && <Divider />}
                  <StyledFormControlLabel
                    control={renderRadio(optionValue)}
                    disabled={disabled}
                    label={
                      <OptionLabelStack direction="row">
                        {icon}
                        <OptionTextStack direction="row">
                          <Stack>
                            <LabelTypography variant="body2">
                              {label}
                            </LabelTypography>
                            {secondary && (
                              <Typography
                                color="textSecondary"
                                variant="caption"
                              >
                                {secondary}
                              </Typography>
                            )}
                          </Stack>
                          {disabled && disabledReason && (
                            <ReasonChip label={disabledReason} size="small" />
                          )}
                        </OptionTextStack>
                      </OptionLabelStack>
                    }
                    value={optionValue}
                  />
                  {children}
                </Fragment>
              ),
            )}
          </RadioGroup>
        </OptionsPaper>
      )}
    </StyledFormControl>
  );
};

export default ListRadioGroup;
