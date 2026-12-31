"use client";

import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import {
  type DefaultValues,
  type FieldPathValue,
  useForm,
  useWatch,
} from "react-hook-form";
import { NumericFormat } from "react-number-format";

import {
  type PrepaidPlanForm,
  QUANTITY_MAX,
  UNIT_PRICE_MAX,
  usePrepaidPlanFormSchema,
} from "./definitions";

import ErrorAlert from "@/components/ErrorAlert";
import FormBox from "@/components/FormBox";
import LocalizedTextFields from "@/components/LocalizedTextFields";
import NumberSpinner from "@/components/NumberSpinner";

import { BRAND_CURRENCY } from "@/constants/currency";

import { zodResolver } from "@hookform/resolvers/zod";

import { useCatalogItemOptions } from "@/hooks/useCatalogItemOptions";
import { useFormatMoney } from "@/hooks/useFormatMoney";

import { apiClient } from "@/lib/api-client";

import {
  Alert,
  Autocomplete,
  FormControl,
  FormControlLabel,
  FormHelperText,
  Grid,
  Switch,
  TextField,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { PrepaidPlan } from "@/types/prepaid";

import { getErrorMessage } from "@/utils/errors";
import { localize, toLocalizedFormValue } from "@/utils/locale";

const StyledGrid = styled(Grid)({
  width: "100%",
});

export const PREPAID_PLAN_FORM_ID = "prepaid-plan-form";

interface PrepaidPlanDialogProps {
  mutate: () => void;
  plan: PrepaidPlan | null;
}

const PrepaidPlanDialog = ({ mutate, plan }: PrepaidPlanDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();

  const tPrepaid = useTranslations("prepaid");

  const formatMoney = useFormatMoney();

  const prepaidPlanFormSchema = usePrepaidPlanFormSchema();
  const {
    control,
    formState: { dirtyFields, errors, isSubmitted },
    handleSubmit,
    setValue,
  } = useForm<PrepaidPlanForm>({
    defaultValues: {
      catalogItemId: plan?.catalogItem.id ?? "",
      giftQuantity: plan?.giftQuantity ?? 1,
      isActive: plan?.isActive ?? true,
      name: toLocalizedFormValue(plan?.name),
      paidQuantity: plan?.paidQuantity ?? 5,
      unitPrice: plan ? Number(plan.unitPrice) : undefined,
    } satisfies DefaultValues<PrepaidPlanForm>,
    resolver: zodResolver(prepaidPlanFormSchema),
  });

  const [catalogItemId, giftQuantity, isActive, name, paidQuantity, unitPrice] =
    useWatch({
      control,
      name: [
        "catalogItemId",
        "giftQuantity",
        "isActive",
        "name",
        "paidQuantity",
        "unitPrice",
      ],
    });

  const {
    error: catalogError,
    isLoading: catalogLoading,
    items: catalogItems,
    mutate: mutateCatalog,
  } = useCatalogItemOptions();

  const itemOptions = plan
    ? [
        {
          id: plan.catalogItem.id,
          name: localize(plan.catalogItem.name, locale),
        },
      ]
    : catalogItems
        .filter(
          ({ discontinued, ownerOrganizationId }) =>
            !discontinued && ownerOrganizationId === null,
        )
        .map(({ id, name }) => ({ id, name: localize(name, locale) }));

  const suggestedPriceOf = (id: string | undefined) =>
    Number(catalogItems.find((item) => item.id === id)?.suggestedPrice ?? 0);
  const suggestedPrice = suggestedPriceOf(catalogItemId);

  const setFieldValue = <Name extends keyof PrepaidPlanForm>(
    field: Name,
    value: FieldPathValue<PrepaidPlanForm, Name> | undefined,
  ) =>
    setValue(field, value as FieldPathValue<PrepaidPlanForm, Name>, {
      shouldDirty: true,
      shouldValidate: isSubmitted,
    });

  const onSubmitHandler = async (values: PrepaidPlanForm) => {
    try {
      setDialog({ confirmLoading: true });

      if (plan) {
        const changes = {
          ...(dirtyFields.giftQuantity && {
            giftQuantity: values.giftQuantity,
          }),
          ...(dirtyFields.isActive && { isActive: values.isActive }),
          ...(dirtyFields.name && { name: values.name }),
          ...(dirtyFields.paidQuantity && {
            paidQuantity: values.paidQuantity,
          }),
          ...(dirtyFields.unitPrice && { unitPrice: values.unitPrice }),
        };

        if (!Object.keys(changes).length) {
          closeDialog();

          return;
        }

        await apiClient.PATCH("/api/prepaid-plans/{prepaidPlanId}", {
          body: changes,
          params: { path: { prepaidPlanId: plan.id } },
        });
      } else await apiClient.POST("/api/prepaid-plans", { body: values });

      enqueueSnackbar(
        tPrepaid(`plans.actions.${plan ? "update" : "create"}.success`, {
          name: localize(values.name, locale),
        }),
        { variant: "success" },
      );

      closeDialog();

      mutate();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={PREPAID_PLAN_FORM_ID} onSubmit={onSubmit}>
      {catalogError && <ErrorAlert onRetry={() => mutateCatalog()} />}
      <Autocomplete
        disabled={!!plan}
        fullWidth
        getOptionKey={({ id }) => id}
        getOptionLabel={({ name }) => name}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        loading={catalogLoading}
        onChange={(_event, option) => {
          setFieldValue("catalogItemId", option?.id ?? "");
          const optionPrice = suggestedPriceOf(option?.id);
          if (optionPrice) setFieldValue("unitPrice", optionPrice);
        }}
        options={itemOptions}
        renderInput={(params) => (
          <TextField
            {...params}
            error={!!errors.catalogItemId}
            helperText={
              errors.catalogItemId?.message ||
              tPrepaid(
                plan ? "plans.catalogItem.locked" : "plans.catalogItem.hint",
              )
            }
            label={tPrepaid("plans.catalogItem.label")}
            required
          />
        )}
        value={itemOptions.find(({ id }) => id === catalogItemId) ?? null}
      />
      <LocalizedTextFields
        fields={(lang) => [
          {
            error: !!errors.name?.[lang],
            fullWidth: true,
            helperText: errors.name?.[lang]?.message,
            label: tPrepaid("plans.name.label"),
            onChange: (event) =>
              setFieldValue("name", { ...name, [lang]: event.target.value }),
            placeholder: tPrepaid("plans.name.placeholder"),
            required: true,
            value: name?.[lang] || "",
          },
        ]}
      />
      <StyledGrid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <NumberSpinner
            error={!!errors.paidQuantity}
            fullWidth
            helperText={errors.paidQuantity?.message}
            label={tPrepaid("plans.paidQuantity")}
            max={QUANTITY_MAX}
            min={1}
            onValueChange={(value) =>
              setFieldValue("paidQuantity", value ?? undefined)
            }
            value={paidQuantity ?? null}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <NumberSpinner
            error={!!errors.giftQuantity}
            fullWidth
            helperText={errors.giftQuantity?.message}
            label={tPrepaid("plans.giftQuantity")}
            max={QUANTITY_MAX}
            min={0}
            onValueChange={(value) =>
              setFieldValue("giftQuantity", value ?? undefined)
            }
            value={giftQuantity ?? null}
          />
        </Grid>
      </StyledGrid>
      <NumericFormat
        allowNegative={false}
        customInput={TextField}
        decimalScale={0}
        error={!!errors.unitPrice}
        fullWidth
        helperText={
          errors.unitPrice?.message || tPrepaid("plans.unitPriceHint")
        }
        isAllowed={({ floatValue }) =>
          floatValue === undefined || floatValue <= UNIT_PRICE_MAX
        }
        label={tPrepaid("unitPrice")}
        onValueChange={({ floatValue }) => {
          if (floatValue !== unitPrice) setFieldValue("unitPrice", floatValue);
        }}
        required
        thousandSeparator=","
        value={unitPrice ?? ""}
      />
      {unitPrice !== undefined && unitPrice < suggestedPrice && (
        <Alert severity="warning">
          {tPrepaid("plans.unitPriceWarning", {
            suggestedPrice: formatMoney(suggestedPrice, BRAND_CURRENCY),
          })}
        </Alert>
      )}
      <FormControl>
        <FormControlLabel
          control={
            <Switch
              checked={isActive}
              onChange={(_event, checked) => setFieldValue("isActive", checked)}
            />
          }
          label={tPrepaid("plans.isActive.label")}
        />
        <FormHelperText>{tPrepaid("plans.isActive.hint")}</FormHelperText>
      </FormControl>
    </FormBox>
  );
};

export default PrepaidPlanDialog;
