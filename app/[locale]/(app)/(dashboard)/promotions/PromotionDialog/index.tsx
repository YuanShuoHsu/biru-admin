"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useMemo } from "react";
import {
  type DefaultValues,
  type FieldPathValue,
  useForm,
  useWatch,
} from "react-hook-form";
import { NumericFormat } from "react-number-format";

import {
  DISCOUNT_AMOUNT_MAX,
  type PromotionForm,
  usePromotionFormSchema,
} from "./definitions";

import ErrorAlert from "@/components/ErrorAlert";
import FormBox from "@/components/FormBox";
import LocalizedTextFields from "@/components/LocalizedTextFields";
import OpeningHoursField from "@/components/OpeningHoursField";
import OrganizationSelectOption from "@/components/OrganizationSelectOption";

import { BRAND_CURRENCY } from "@/constants/currency";
import { PLATFORM_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import { useCatalogItemOptions } from "@/hooks/useCatalogItemOptions";

import { apiClient } from "@/lib/api-client";

import {
  Autocomplete,
  FormControl,
  FormControlLabel,
  FormHelperText,
  Grid,
  InputAdornment,
  MenuItem,
  Stack,
  Switch,
  TextField,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { couponDiscountTypeValues } from "@/types/api";
import type { CatalogItem, CatalogSection } from "@/types/catalog";
import type { OrganizationResponse } from "@/types/organizations";
import type { Promotion } from "@/types/promotions";

import { getErrorMessage } from "@/utils/errors";
import { localize, toLocalizedFormValue } from "@/utils/locale";
import { getOrganizationLabel } from "@/utils/organizations";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

// 互相連動的欄位要整組送出，只送其中一欄會和別人剛存的值混成沒人設定過的促銷
const LINKED_FIELDS: (keyof PromotionForm)[][] = [
  ["discountType", "discountValue"],
  ["applicableOrganizationIds", "catalogItemIds", "catalogSectionIds"],
];

const StyledGrid = styled(Grid)({
  width: "100%",
});

const HoursStack = styled(Stack)({
  width: "100%",
});

export const PROMOTION_FORM_ID = "promotion-form";

type Target = CatalogItem | CatalogSection;

// 單店獨家的品項與分類只能用在只適用該門市的促銷
const isUsableIn =
  (organizationIds: string[]) =>
  ({ ownerOrganizationId }: Target) =>
    ownerOrganizationId === null ||
    (organizationIds.length === 1 &&
      organizationIds[0] === ownerOrganizationId);

interface PromotionDialogProps {
  mutate: () => void;
  organizations: OrganizationResponse[];
  promotion: Promotion | null;
}

const PromotionDialog = ({
  mutate,
  organizations,
  promotion,
}: PromotionDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tPromotions = useTranslations("promotions");

  const promotionFormSchema = usePromotionFormSchema();
  const {
    control,
    formState: { dirtyFields, errors, isSubmitted },
    handleSubmit,
    setValue,
    trigger,
  } = useForm<PromotionForm>({
    defaultValues: {
      applicableOrganizationIds: promotion?.applicableOrganizationIds ?? [],
      availableHours: promotion?.availableHours ?? "",
      catalogItemIds: promotion?.catalogItems.map(({ id }) => id) ?? [],
      catalogSectionIds: promotion?.catalogSections.map(({ id }) => id) ?? [],
      discountType: promotion?.discountType ?? "percentage",
      discountValue: promotion ? Number(promotion.discountValue) : undefined,
      isActive: promotion?.isActive ?? true,
      isMemberOnly: promotion?.isMemberOnly ?? false,
      name: toLocalizedFormValue(promotion?.name),
      validFrom: promotion?.validFrom ?? "",
      validThrough: promotion?.validThrough ?? "",
    } satisfies DefaultValues<PromotionForm>,
    resolver: zodResolver(promotionFormSchema),
  });

  const [
    applicableOrganizationIds,
    availableHours,
    catalogItemIds,
    catalogSectionIds,
    discountType,
    discountValue,
    isActive,
    isMemberOnly,
    name,
    validFrom,
    validThrough,
  ] = useWatch({
    control,
    name: [
      "applicableOrganizationIds",
      "availableHours",
      "catalogItemIds",
      "catalogSectionIds",
      "discountType",
      "discountValue",
      "isActive",
      "isMemberOnly",
      "name",
      "validFrom",
      "validThrough",
    ],
  });

  const validFromDate = useMemo(
    () => (validFrom ? dayjs(validFrom) : null),
    [validFrom],
  );
  const validThroughDate = useMemo(
    () => (validThrough ? dayjs(validThrough) : null),
    [validThrough],
  );

  const {
    error: catalogError,
    isLoading: catalogLoading,
    items: catalogItems,
    mutate: mutateCatalog,
    sections: catalogSections,
  } = useCatalogItemOptions();

  const setFieldValue = <Name extends keyof PromotionForm>(
    field: Name,
    value: FieldPathValue<PromotionForm, Name> | undefined,
  ) =>
    setValue(field, value as FieldPathValue<PromotionForm, Name>, {
      shouldDirty: true,
      shouldValidate: isSubmitted,
    });

  const toTargetOptions = (
    rows: Target[],
    selectedIds: string[],
    saved: Promotion["catalogItems"] = [],
  ) => {
    const options = rows
      .filter(isUsableIn(applicableOrganizationIds))
      .map(({ id, name }) => ({ id, name: localize(name, locale) }));

    return [
      ...options,
      ...selectedIds
        .filter((id) => !options.some((option) => option.id === id))
        .map((id) => {
          const savedName = saved.find((target) => target.id === id)?.name;
          const label = savedName ? localize(savedName, locale) : id;

          return {
            id,
            name:
              catalogLoading || catalogError
                ? label
                : tPromotions("targets.notInCatalog", { name: label }),
          };
        }),
    ];
  };

  const allOrganizationsOption = {
    disabled: false,
    id: "",
    name: tPromotions("organizations.all"),
  };
  const organizationOptions = [
    allOrganizationsOption,
    ...organizations.map((organization) => ({
      disabled:
        !!organization.closedAt &&
        !promotion?.applicableOrganizationIds?.includes(organization.id),
      id: organization.id,
      name: getOrganizationLabel(tCommon, organization),
    })),
  ];

  const handleOrganizationsChange = (selected: { id: string }[]) => {
    const organizationIds =
      selected.at(-1)?.id === ""
        ? []
        : selected.map(({ id }) => id).filter(Boolean);
    const dropUnusable = (ids: string[], rows: Target[]) => {
      const unusableIds = rows
        .filter((row) => !isUsableIn(organizationIds)(row))
        .map(({ id }) => id);

      return ids.filter((id) => !unusableIds.includes(id));
    };

    setFieldValue("applicableOrganizationIds", organizationIds);
    setFieldValue("catalogItemIds", dropUnusable(catalogItemIds, catalogItems));
    setFieldValue(
      "catalogSectionIds",
      dropUnusable(catalogSectionIds, catalogSections),
    );
  };

  const currencies = new Set(
    (applicableOrganizationIds.length
      ? organizations.filter(({ id }) => applicableOrganizationIds.includes(id))
      : organizations
    ).map(({ currency }) => currency),
  );
  const currency =
    currencies.size > 1 ? "" : ([...currencies][0] ?? BRAND_CURRENCY);

  const targetFields = [
    {
      field: "catalogSectionIds",
      options: toTargetOptions(
        catalogSections,
        catalogSectionIds,
        promotion?.catalogSections,
      ),
      value: catalogSectionIds,
    },
    {
      field: "catalogItemIds",
      options: toTargetOptions(
        catalogItems,
        catalogItemIds,
        promotion?.catalogItems,
      ),
      value: catalogItemIds,
    },
  ] as const;

  const dateFields = [
    { field: "validFrom", maxDateTime: validThroughDate, value: validFromDate },
    {
      field: "validThrough",
      minDateTime: validFromDate,
      value: validThroughDate,
    },
  ] as const;

  const onSubmitHandler = async (values: PromotionForm) => {
    try {
      setDialog({ confirmLoading: true });

      const body = {
        ...values,
        applicableOrganizationIds: values.applicableOrganizationIds.length
          ? values.applicableOrganizationIds
          : null,
        availableHours: values.availableHours || null,
        validFrom: values.validFrom || null,
        validThrough: values.validThrough || null,
      };

      if (promotion) {
        const isChanged = (field: keyof PromotionForm) =>
          (
            LINKED_FIELDS.find((fields) => fields.includes(field)) ?? [field]
          ).some((linked) => dirtyFields[linked]);
        const changes: Partial<typeof body> = Object.fromEntries(
          Object.entries(body).filter(([field]) =>
            isChanged(field as keyof PromotionForm),
          ),
        );

        if (!Object.keys(changes).length) {
          closeDialog();

          return;
        }

        await apiClient.PATCH("/api/promotions/{promotionId}", {
          body: changes,
          params: { path: { promotionId: promotion.id } },
        });
      } else await apiClient.POST("/api/promotions", { body });

      enqueueSnackbar(
        tPromotions(`actions.${promotion ? "update" : "create"}.success`, {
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
    <FormBox id={PROMOTION_FORM_ID} onSubmit={onSubmit}>
      <LocalizedTextFields
        fields={(lang) => [
          {
            error: !!errors.name?.[lang],
            fullWidth: true,
            helperText:
              errors.name?.[lang]?.message || tPromotions("name.hint"),
            label: tPromotions("name.label"),
            onChange: (event) =>
              setFieldValue("name", { ...name, [lang]: event.target.value }),
            placeholder: tPromotions("name.placeholder"),
            required: true,
            value: name?.[lang] || "",
          },
        ]}
      />
      <StyledGrid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            fullWidth
            label={tPromotions("discountType.label")}
            onChange={(event) =>
              setFieldValue(
                "discountType",
                event.target.value as PromotionForm["discountType"],
              )
            }
            required
            select
            value={discountType}
          >
            {couponDiscountTypeValues.map((type) => (
              <MenuItem key={type} value={type}>
                {tPromotions(`discountType.${type}`)}
              </MenuItem>
            ))}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <NumericFormat
            allowNegative={false}
            customInput={TextField}
            decimalScale={discountType === "percentage" ? 2 : 0}
            error={!!errors.discountValue}
            fullWidth
            helperText={
              errors.discountValue?.message ||
              tPromotions(`discountValue.hint.${discountType}`)
            }
            isAllowed={({ floatValue }) =>
              floatValue === undefined || floatValue <= DISCOUNT_AMOUNT_MAX
            }
            label={tPromotions("discountValue.label")}
            onValueChange={({ floatValue }) => {
              if (floatValue !== discountValue)
                setFieldValue("discountValue", floatValue);
            }}
            required
            slotProps={{
              input: {
                endAdornment: (
                  <InputAdornment position="end">
                    {discountType === "percentage" ? "%" : currency}
                  </InputAdornment>
                ),
              },
            }}
            thousandSeparator=","
            value={discountValue ?? ""}
          />
        </Grid>
      </StyledGrid>
      <Autocomplete
        fullWidth
        getOptionDisabled={({ disabled }) => disabled}
        getOptionKey={({ id }) => id}
        getOptionLabel={({ name }) => name}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        multiple
        onChange={(_event, value) => handleOrganizationsChange(value)}
        options={organizationOptions}
        renderInput={(params) => (
          <TextField
            {...params}
            helperText={tPromotions("organizations.hint")}
            label={tPromotions("organizations.label")}
          />
        )}
        renderOption={({ key, ...props }, { id, name }) => {
          const organization = organizations.find((store) => store.id === id);

          return (
            <li key={key} {...props}>
              {organization ? (
                <OrganizationSelectOption organization={organization} />
              ) : (
                name
              )}
            </li>
          );
        }}
        value={
          applicableOrganizationIds.length
            ? organizationOptions.filter(({ id }) =>
                applicableOrganizationIds.includes(id),
              )
            : [allOrganizationsOption]
        }
      />
      {catalogError && <ErrorAlert onRetry={() => mutateCatalog()} />}
      {targetFields.map(({ field, options, value }) => (
        <Autocomplete
          fullWidth
          getOptionKey={({ id }) => id}
          getOptionLabel={({ name }) => name}
          isOptionEqualToValue={(option, selected) => option.id === selected.id}
          key={field}
          loading={catalogLoading}
          multiple
          onChange={(_event, selected) => {
            setFieldValue(
              field,
              selected.map(({ id }) => id),
            );
            // 選了分類或品項其中一個，兩邊的「至少選一項」要一起消失
            if (isSubmitted)
              void trigger(["catalogSectionIds", "catalogItemIds"]);
          }}
          options={options}
          renderInput={(params) => (
            <TextField
              {...params}
              error={!!errors[field]}
              helperText={
                errors[field]?.message || tPromotions(`${field}.hint`)
              }
              label={tPromotions(`${field}.label`)}
            />
          )}
          value={options.filter(({ id }) => value.includes(id))}
        />
      ))}
      <HoursStack>
        <OpeningHoursField
          error={!!errors.availableHours}
          fullWidth
          label={`${tPromotions("availableHours.label")} ${tCommon("optional")}`}
          onChange={(value) => setFieldValue("availableHours", value)}
          value={availableHours}
        />
        <FormHelperText error={!!errors.availableHours}>
          {tPromotions("availableHours.hint")}
        </FormHelperText>
      </HoursStack>
      <StyledGrid container spacing={2}>
        {dateFields.map(({ field, value, ...limits }) => (
          <Grid key={field} size={{ xs: 12, sm: 6 }}>
            <DateTimePicker
              {...Object.fromEntries(
                Object.entries(limits).map(([limit, date]) => [
                  limit,
                  date?.isValid() ? date : undefined,
                ]),
              )}
              label={`${tPromotions(`${field}.label`)} ${tCommon("optional")}`}
              onChange={(date) =>
                setFieldValue(
                  field,
                  !date
                    ? ""
                    : date.isValid()
                      ? date.startOf("minute").toISOString()
                      : "Invalid Date",
                )
              }
              slotProps={{
                field: { clearable: true },
                textField: {
                  error: !!errors[field],
                  fullWidth: true,
                  helperText: errors[field]?.message,
                },
              }}
              timezone={PLATFORM_TIMEZONE}
              value={value}
            />
          </Grid>
        ))}
      </StyledGrid>
      {(["isMemberOnly", "isActive"] as const).map((field) => (
        <FormControl key={field}>
          <FormControlLabel
            control={
              <Switch
                checked={field === "isActive" ? isActive : isMemberOnly}
                onChange={(_event, checked) => setFieldValue(field, checked)}
              />
            }
            label={tPromotions(`${field}.label`)}
          />
          <FormHelperText>{tPromotions(`${field}.hint`)}</FormHelperText>
        </FormControl>
      ))}
    </FormBox>
  );
};

export default PromotionDialog;
