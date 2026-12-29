"use client";

import { useTranslations } from "next-intl";
import { useFieldArray, useFormContext, useWatch } from "react-hook-form";

import {
  type ChecklistItemsForm,
  EMPTY_ITEM,
  ITEMS_MAX,
  MEASUREMENT_LIMIT,
  toMeasurement,
} from "../ChecklistTemplateDialog/definitions";

import NumberField from "@/components/NumberField";

import {
  Add,
  ArrowDownward,
  ArrowUpward,
  DeleteOutlined,
} from "@mui/icons-material";
import {
  Button,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { checklistItemTypeValues } from "@/types/api";

const ItemRowStack = styled(Stack)(({ theme }) => ({
  alignItems: "flex-start",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const ItemActionsStack = styled(Stack)(({ theme }) => ({
  marginTop: theme.spacing(1),
}));

const ChecklistItemFields = () => {
  const tChecklists = useTranslations("checklists.templates");

  const {
    control,
    formState: { errors, isSubmitted },
    register,
    setValue,
  } = useFormContext<ChecklistItemsForm>();

  const { append, fields, move, remove } = useFieldArray({
    control,
    name: "items",
  });

  const items = useWatch({ control, name: "items" });

  const measurementField = (index: number, name: "maxValue" | "minValue") => (
    <NumberField
      error={!!errors.items?.[index]?.[name]}
      helperText={errors.items?.[index]?.[name]?.message}
      label={tChecklists(`items.${name}`)}
      max={MEASUREMENT_LIMIT}
      min={-MEASUREMENT_LIMIT}
      onValueChange={(value) =>
        setValue(`items.${index}.${name}`, value != null ? String(value) : "", {
          shouldValidate: isSubmitted,
        })
      }
      value={toMeasurement(items[index]?.[name] ?? "")}
    />
  );

  return (
    <>
      {fields.map(({ id }, index) => (
        <ItemRowStack direction="row" key={id}>
          <TextField
            error={!!errors.items?.[index]?.label}
            helperText={errors.items?.[index]?.label?.message}
            label={tChecklists("items.itemLabel")}
            required
            {...register(`items.${index}.label`)}
          />
          <TextField
            label={tChecklists("items.type.label")}
            onChange={(event) =>
              setValue(
                `items.${index}`,
                {
                  ...items[index],
                  maxValue: "",
                  minValue: "",
                  type: event.target
                    .value as ChecklistItemsForm["items"][number]["type"],
                  unit: "",
                },
                { shouldValidate: isSubmitted },
              )
            }
            select
            value={items[index]?.type ?? "check"}
          >
            {checklistItemTypeValues.map((value) => (
              <MenuItem key={value} value={value}>
                {tChecklists(`items.type.${value}`)}
              </MenuItem>
            ))}
          </TextField>
          {items[index]?.type === "number" && (
            <>
              <TextField
                label={tChecklists("items.unit")}
                slotProps={{ htmlInput: { maxLength: 10 } }}
                {...register(`items.${index}.unit`)}
              />
              {measurementField(index, "minValue")}
              {measurementField(index, "maxValue")}
            </>
          )}
          <ItemActionsStack direction="row">
            <Tooltip title={tChecklists("items.moveUp")}>
              <span>
                <IconButton
                  aria-label={tChecklists("items.moveUp")}
                  disabled={index === 0}
                  onClick={() => move(index, index - 1)}
                  size="small"
                >
                  <ArrowUpward fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title={tChecklists("items.moveDown")}>
              <span>
                <IconButton
                  aria-label={tChecklists("items.moveDown")}
                  disabled={index === fields.length - 1}
                  onClick={() => move(index, index + 1)}
                  size="small"
                >
                  <ArrowDownward fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title={tChecklists("items.remove")}>
              <IconButton
                color="error"
                onClick={() => remove(index)}
                size="small"
              >
                <DeleteOutlined fontSize="small" />
              </IconButton>
            </Tooltip>
          </ItemActionsStack>
        </ItemRowStack>
      ))}
      <Button
        disabled={fields.length >= ITEMS_MAX}
        onClick={() => append(EMPTY_ITEM)}
        startIcon={<Add />}
        variant="outlined"
      >
        {tChecklists("items.add")}
      </Button>
    </>
  );
};

export default ChecklistItemFields;
