// https://mui.com/material-ui/react-number-field/#SpinnerDemo.tsx

import { useTranslations } from "next-intl";
import { useId } from "react";

import { NumberField as BaseNumberField } from "@base-ui/react/number-field";

import { Add, Clear, OpenInFull, Remove } from "@mui/icons-material";
import {
  Button,
  FormControl,
  FormHelperText,
  FormLabel,
  IconButton,
  OutlinedInput,
  Stack,
  type ButtonProps,
} from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledFormControl = styled(FormControl)(({ theme }) => ({
  "& .MuiButton-root": {
    borderColor: theme.vars.palette.divider,
    minWidth: 0,
    backgroundColor: theme.vars.palette.action.hover,

    "&:not(.Mui-disabled)": {
      color: theme.vars.palette.text.primary,
    },

    // BUG(base-ui): 按下時換 icon 觸發 mouseover，會多減/多加一次
    "& svg": {
      pointerEvents: "none",
    },
  },
}));

const StyledStack = styled(Stack)({
  justifyContent: "space-between",
  alignItems: "center",
});

const ScrubAreaSpan = styled("span")({
  userSelect: "none",
  width: "max-content",
});

const StyledFormLabel = styled(FormLabel)(({ theme }) => ({
  display: "inline-block",
  cursor: "ew-resize",
  fontSize: "0.875rem",
  color: theme.vars.palette.text.primary,
  fontWeight: 500,
  lineHeight: 1.5,
  marginBottom: theme.spacing(0.5),
}));

const StyledOpenInFull = styled(OpenInFull)({
  transform: "translateY(12.5%) rotate(45deg)",
});

const ClearButton = styled(IconButton, {
  shouldForwardProp: (prop) => prop !== "visible",
})<{ visible: boolean }>(({ visible }) => ({
  visibility: visible ? "visible" : "hidden",
}));

const FlexDiv = styled("div")({
  display: "flex",
});

const DecrementButton = styled(Button)({
  borderTopRightRadius: 0,
  borderBottomRightRadius: 0,
  borderRight: "0px",

  "&.Mui-disabled": {
    borderRight: "0px",
  },
});

const StyledOutlinedInput = styled(OutlinedInput)({
  paddingRight: 0,
  borderRadius: 0,
  flex: 1,

  "& input": {
    textAlign: "center",
  },
});

const IncrementButton = styled(Button)({
  borderTopLeftRadius: 0,
  borderBottomLeftRadius: 0,
  borderLeft: "0px",

  "&.Mui-disabled": {
    borderLeft: "0px",
  },
});

interface NumberSpinnerProps extends BaseNumberField.Root.Props {
  className?: string;
  clearable?: boolean;
  error?: boolean;
  fullWidth?: boolean;
  helperText?: string;
  label?: React.ReactNode;
  placeholder?: string;
  size?: "small" | "medium";
  slotProps?: {
    decrement?: ButtonProps;
    increment?: ButtonProps;
  };
}

const NumberSpinner = ({
  className,
  clearable,
  error,
  fullWidth,
  helperText,
  id: idProp,
  label,
  placeholder,
  size = "medium",
  slotProps,
  ...other
}: NumberSpinnerProps) => {
  let id = useId();
  if (idProp) id = idProp;

  const tCommon = useTranslations("common");

  return (
    <BaseNumberField.Root
      {...other}
      render={(props, state) => (
        <StyledFormControl
          className={className}
          disabled={state.disabled}
          error={error}
          fullWidth={fullWidth}
          ref={props.ref}
          required={state.required}
          size={size}
          variant="outlined"
        >
          {props.children}
        </StyledFormControl>
      )}
    >
      {(label || clearable) && (
        <StyledStack direction="row">
          <BaseNumberField.ScrubArea render={<ScrubAreaSpan />}>
            <StyledFormLabel htmlFor={id}>{label}</StyledFormLabel>
            <BaseNumberField.ScrubAreaCursor>
              <StyledOpenInFull fontSize="small" />
            </BaseNumberField.ScrubAreaCursor>
          </BaseNumberField.ScrubArea>
          {clearable && (
            <ClearButton
              disabled={other.disabled}
              onClick={() => other.onValueChange?.(null, {} as never)}
              size="small"
              tabIndex={-1}
              visible={other.value != null}
            >
              <Clear fontSize="small" />
            </ClearButton>
          )}
        </StyledStack>
      )}
      <FlexDiv onClick={(event) => event.stopPropagation()}>
        <BaseNumberField.Decrement
          render={
            <DecrementButton
              aria-label={tCommon("decrease")}
              size={size}
              variant="outlined"
              {...slotProps?.decrement}
            />
          }
        >
          <Remove fontSize={size} />
        </BaseNumberField.Decrement>
        <BaseNumberField.Input
          id={id}
          render={(props, state) => (
            <StyledOutlinedInput
              inputRef={props.ref}
              onBlur={props.onBlur}
              onChange={props.onChange}
              onFocus={props.onFocus}
              onKeyDown={props.onKeyDown}
              onKeyUp={props.onKeyUp}
              placeholder={placeholder}
              slotProps={{
                input: {
                  ...props,
                  "aria-label": label ? undefined : tCommon("quantity"),
                  size:
                    Math.max(
                      (other.min?.toString() || "").length,
                      state.inputValue.length || 1,
                    ) + 1,
                },
              }}
              value={state.inputValue}
            />
          )}
        />
        <BaseNumberField.Increment
          render={
            <IncrementButton
              aria-label={tCommon("increase")}
              size={size}
              variant="outlined"
              {...slotProps?.increment}
            />
          }
        >
          <Add fontSize={size} />
        </BaseNumberField.Increment>
      </FlexDiv>
      {helperText && <FormHelperText>{helperText}</FormHelperText>}
    </BaseNumberField.Root>
  );
};

export default NumberSpinner;
