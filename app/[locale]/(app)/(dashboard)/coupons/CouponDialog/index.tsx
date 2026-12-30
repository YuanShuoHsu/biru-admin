"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { NumericFormat } from "react-number-format";

import { type CouponFormValues, useCouponFormSchema } from "../definitions";

import ErrorAlert from "@/components/ErrorAlert";
import FormBox from "@/components/FormBox";
import NumberSpinner from "@/components/NumberSpinner";
import OrganizationSelectOption from "@/components/OrganizationSelectOption";

import { PLATFORM_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  Autocomplete,
  FormControl,
  FormControlLabel,
  FormHelperText,
  Grid,
  InputAdornment,
  MenuItem,
  Switch,
  TextField,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";

import { useCatalogItemOptions } from "@/hooks/useCatalogItemOptions";

import { useDialogStore } from "@/providers/dialog-store-provider";

import {
  couponDiscountTypeValues,
  couponIssueTriggerValues,
  couponScopeValues,
} from "@/types/api";
import type { CatalogItem, CatalogSection } from "@/types/catalog";
import type { Coupon, CreateCouponDto, UpdateCouponDto } from "@/types/coupons";
import type { OrganizationResponse } from "@/types/organizations";
import type { CreatePartnerCodeDto } from "@/types/partners";

import { isManagedElsewhere } from "@/utils/coupons";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { localize } from "@/utils/locale";
import { getOrganizationLabel } from "@/utils/organizations";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const MAX_DISCOUNTED_QUANTITY_MAX = 9999;
const PER_USER_LIMIT_MAX = 9999;
const POINTS_COST_MAX = 100000;
const TOTAL_LIMIT_MAX = 1000000;

// 互相連動的欄位要整組送出，只送其中一欄會和別人剛存的值混成沒人設定過的優惠
const LINKED_FIELDS: (keyof CouponFormValues)[][] = [
  ["discountType", "discountValue"],
  [
    "maxDiscountedQuantity",
    "menuItemIds",
    "menuSectionIds",
    "requiredMenuSectionIds",
    "scope",
  ],
  [
    "isClaimable",
    "isPublic",
    "issueMinSpend",
    "issueTrigger",
    "newCustomerOnly",
    "perUserLimit",
    "pointsCost",
  ],
];

// 合作碼的會員限制與發放方式由後端固定，帶了會被拒絕
const PARTNER_CODE_EXCLUDED_FIELDS = new Set<keyof CreateCouponDto>([
  "isActive",
  "isClaimable",
  "isPublic",
  "issueMinSpend",
  "issueTrigger",
  "perUserLimit",
  "pointsCost",
]);

const StyledGrid = styled(Grid)({
  width: "100%",
});

const StyledFormControlLabel = styled(FormControlLabel)({
  alignSelf: "flex-start",
});

const issueTriggerOptions: CouponFormValues["issueTrigger"][] = [
  "none",
  ...couponIssueTriggerValues,
];

const withUnlistedOptions = (
  options: { id: string; name: string }[],
  selectedIds: string[],
  savedIds: string[] | null | undefined,
  savedNames: string[] | null | undefined,
  toUnlistedName: (name: string) => string,
) => [
  ...options.map(({ id, name }) => ({ id, name })),
  ...selectedIds
    .filter((id) => !options.some((option) => option.id === id))
    .map((id) => {
      const name = savedNames?.[savedIds?.indexOf(id) ?? -1] ?? id;

      return { id, name: toUnlistedName(name) };
    }),
];

// 單店獨家的品項與分類只能用在只適用該店家的券
const isUsableIn =
  (organizationIds: string[]) =>
  ({ ownerOrganizationId }: CatalogItem | CatalogSection) =>
    ownerOrganizationId === null ||
    (organizationIds.length === 1 &&
      organizationIds[0] === ownerOrganizationId);

interface CouponDialogProps {
  coupon: Coupon | null;
  mutate: () => void;
  isTreat?: boolean;
  organizations: OrganizationResponse[];
  partnerId?: string;
}

const CouponDialog = ({
  coupon,
  isTreat = false,
  mutate,
  organizations,
  partnerId,
}: CouponDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tCoupons = useTranslations("coupons");
  const tPartners = useTranslations("partners");

  const couponFormSchema = useCouponFormSchema(coupon ?? undefined);
  const {
    control,
    formState: { dirtyFields, errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<CouponFormValues>({
    defaultValues: {
      applicableOrganizationIds: coupon?.applicableOrganizationIds || [],
      code: coupon?.code || "",
      discountType: coupon?.discountType || "fixed",
      discountValue: coupon ? String(Number(coupon.discountValue)) : "",
      isActive: coupon?.isActive ?? true,
      isClaimable: coupon?.isClaimable ?? false,
      isPublic: coupon?.isPublic ?? false,
      issueMinSpend: coupon?.issueMinSpend
        ? String(Number(coupon.issueMinSpend))
        : "",
      issueTrigger: coupon?.issueTrigger || "none",
      maxDiscountedQuantity:
        coupon?.maxDiscountedQuantity != null
          ? String(coupon.maxDiscountedQuantity)
          : "",
      menuItemIds: coupon?.menuItemIds || [],
      menuSectionIds: coupon?.menuSectionIds || [],
      minSubtotal: coupon?.minSubtotal
        ? String(Number(coupon.minSubtotal))
        : "",
      newCustomerOnly: coupon?.newCustomerOnly ?? false,
      perUserLimit:
        coupon?.perUserLimit != null ? String(coupon.perUserLimit) : "",
      pointsCost: coupon?.pointsCost != null ? String(coupon.pointsCost) : "",
      requiredMenuSectionIds: coupon?.requiredMenuSectionIds || [],
      scope: coupon?.scope || "order",
      totalLimit: coupon?.totalLimit != null ? String(coupon.totalLimit) : "",
      validFrom: coupon?.validFrom ?? "",
      validThrough: coupon?.validThrough ?? "",
    },
    resolver: zodResolver(couponFormSchema),
  });

  const [
    applicableOrganizationIds,
    discountType,
    discountValue,
    isActive,
    isClaimable,
    isPublic,
    issueMinSpend,
    issueTrigger,
    maxDiscountedQuantity,
    menuItemIds,
    menuSectionIds,
    minSubtotal,
    newCustomerOnly,
    perUserLimit,
    pointsCost,
    requiredMenuSectionIds,
    scope,
    totalLimit,
    validFrom,
    validThrough,
  ] = useWatch({
    control,
    name: [
      "applicableOrganizationIds",
      "discountType",
      "discountValue",
      "isActive",
      "isClaimable",
      "isPublic",
      "issueMinSpend",
      "issueTrigger",
      "maxDiscountedQuantity",
      "menuItemIds",
      "menuSectionIds",
      "minSubtotal",
      "newCustomerOnly",
      "perUserLimit",
      "pointsCost",
      "requiredMenuSectionIds",
      "scope",
      "totalLimit",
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
  } = useCatalogItemOptions(scope === "item");

  const toOptions = (rows: (CatalogItem | CatalogSection)[]) =>
    rows
      .filter(isUsableIn(applicableOrganizationIds))
      .map(({ id, name }) => ({ id, name: localize(name, locale) }));
  const catalogSectionOptions = toOptions(catalogSections);

  const toUnlistedName = (name: string) =>
    catalogLoading || catalogError ? name : tCoupons("notInCatalog", { name });
  const sectionOptions = withUnlistedOptions(
    catalogSectionOptions,
    menuSectionIds,
    coupon?.menuSectionIds,
    coupon?.menuSectionNames,
    toUnlistedName,
  );
  const requiredSectionOptions = withUnlistedOptions(
    catalogSectionOptions,
    requiredMenuSectionIds,
    null,
    null,
    toUnlistedName,
  );
  const itemOptions = withUnlistedOptions(
    toOptions(catalogItems),
    menuItemIds,
    coupon?.menuItemIds,
    coupon?.menuItemNames,
    toUnlistedName,
  );
  const currencies = new Set(
    (applicableOrganizationIds.length
      ? organizations.filter(({ id }) => applicableOrganizationIds.includes(id))
      : organizations
    ).map(({ currency }) => currency),
  );
  const currency = currencies.size === 1 ? [...currencies][0] : "";

  const isPointsRedeem = pointsCost !== "";

  // 消費過才拿得到的券，後端不接受限首次消費
  const isIssuedAfterPurchase = isPointsRedeem || issueTrigger === "spend";

  const hasPerUserLimit = perUserLimit !== "";

  const allOrganizationsOption = {
    id: "",
    name: tCoupons("organizationScope.all"),
    disabled: false,
  };
  const storeOptions = organizations.map((organization) => ({
    id: organization.id,
    name: getOrganizationLabel(tCommon, organization),
    disabled:
      !!organization.closedAt &&
      !coupon?.applicableOrganizationIds?.includes(organization.id),
  }));
  const organizationOptions = [allOrganizationsOption, ...storeOptions];

  const onSubmitHandler = async (values: CouponFormValues) => {
    try {
      setDialog({ confirmLoading: true });

      const couponBody: CreateCouponDto = {
        applicableOrganizationIds: values.applicableOrganizationIds.length
          ? values.applicableOrganizationIds
          : null,
        code: values.code,
        discountType: values.discountType,
        discountValue: Number(values.discountValue),
        isActive: values.isActive,
        isClaimable: values.isClaimable,
        isPublic: values.isPublic,
        ...(values.issueTrigger === "spend" &&
          !values.pointsCost && {
            issueMinSpend: Number(values.issueMinSpend),
          }),
        issueTrigger:
          values.issueTrigger === "none" ? null : values.issueTrigger,
        ...(values.scope === "item" && {
          maxDiscountedQuantity: values.maxDiscountedQuantity
            ? Number(values.maxDiscountedQuantity)
            : null,
          menuItemIds: values.menuItemIds,
          menuSectionIds: values.menuSectionIds,
          requiredMenuSectionIds: values.requiredMenuSectionIds.length
            ? values.requiredMenuSectionIds
            : null,
        }),
        minSubtotal: values.minSubtotal ? Number(values.minSubtotal) : null,
        newCustomerOnly: values.newCustomerOnly,
        perUserLimit: values.perUserLimit ? Number(values.perUserLimit) : null,
        pointsCost: values.pointsCost ? Number(values.pointsCost) : null,
        scope: values.scope,
        totalLimit: values.totalLimit ? Number(values.totalLimit) : null,
        validFrom: values.validFrom || null,
        validThrough: values.validThrough || null,
      };
      const body = partnerId
        ? (Object.fromEntries(
            Object.entries(couponBody).filter(
              ([field]) =>
                !PARTNER_CODE_EXCLUDED_FIELDS.has(
                  field as keyof CreateCouponDto,
                ),
            ),
          ) as CreatePartnerCodeDto)
        : couponBody;

      const isChanged = (field: keyof CouponFormValues) =>
        (
          LINKED_FIELDS.find((fields) => fields.includes(field)) ?? [field]
        ).some((name) => dirtyFields[name]);
      const changes: UpdateCouponDto = Object.fromEntries(
        Object.entries(body).filter(([field]) =>
          isChanged(field as keyof CouponFormValues),
        ),
      );

      if (coupon && !Object.keys(changes).length) {
        closeDialog();

        return;
      }

      const path = partnerId
        ? `/api/partners/${partnerId}/codes`
        : "/api/coupons";

      await fetcher(coupon ? `${path}/${coupon.id}` : path, {
        method: coupon ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          coupon ? changes : isTreat ? { ...body, isTreat } : body,
        ),
      });

      enqueueSnackbar(
        partnerId
          ? tPartners(`codes.actions.${coupon ? "update" : "create"}.success`, {
              code: values.code,
            })
          : tCoupons(
              coupon
                ? "actions.updateCoupon.success"
                : "actions.createCoupon.success",
              { code: values.code },
            ),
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
    <FormBox id="coupon-form" onSubmit={onSubmit}>
      <TextField
        error={!!errors.code}
        fullWidth
        helperText={errors.code?.message}
        label={tCoupons("code.label")}
        placeholder={tCoupons("code.placeholder")}
        required
        {...register("code")}
      />
      <TextField
        fullWidth
        label={tCoupons("scope.label")}
        onChange={(e) =>
          setValue("scope", e.target.value as CouponFormValues["scope"], {
            shouldDirty: true,
            shouldValidate: isSubmitted,
          })
        }
        required
        select
        value={scope}
      >
        {couponScopeValues.map((value) => (
          <MenuItem key={value} value={value}>
            {tCoupons(`scope.${value}`)}
          </MenuItem>
        ))}
      </TextField>
      <Autocomplete
        fullWidth
        getOptionLabel={({ name }) => name}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        multiple
        onChange={(_, value) => {
          const addedAll = value[value.length - 1]?.id === "";
          const organizationIds = addedAll
            ? []
            : value.map(({ id }) => id).filter(Boolean);
          const dropUnusable = (
            ids: string[],
            rows: (CatalogItem | CatalogSection)[],
          ) => {
            const unusableIds = rows
              .filter((row) => !isUsableIn(organizationIds)(row))
              .map(({ id }) => id);

            return ids.filter((id) => !unusableIds.includes(id));
          };

          setValue("applicableOrganizationIds", organizationIds, {
            shouldDirty: true,
            shouldValidate: isSubmitted,
          });
          setValue("menuItemIds", dropUnusable(menuItemIds, catalogItems), {
            shouldDirty: true,
          });
          setValue(
            "menuSectionIds",
            dropUnusable(menuSectionIds, catalogSections),
            { shouldDirty: true },
          );
          setValue(
            "requiredMenuSectionIds",
            dropUnusable(requiredMenuSectionIds, catalogSections),
            { shouldDirty: true },
          );
        }}
        getOptionDisabled={({ disabled }) => disabled}
        options={organizationOptions}
        renderInput={(params) => (
          <TextField
            {...params}
            helperText={
              scope === "item" && tCoupons("applicableOrganizationIds.itemHint")
            }
            label={tCoupons("organizationScope.label")}
            placeholder={tCoupons("applicableOrganizationIds.placeholder")}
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
      {scope === "item" && (
        <>
          {catalogError && <ErrorAlert onRetry={() => mutateCatalog()} />}
          <Autocomplete
            fullWidth
            getOptionKey={({ id }) => id}
            getOptionLabel={({ name }) => name}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            multiple
            onChange={(_, value) =>
              setValue(
                "menuSectionIds",
                value.map(({ id }) => id),
                { shouldDirty: true, shouldValidate: isSubmitted },
              )
            }
            loading={catalogLoading}
            options={sectionOptions}
            renderInput={(params) => (
              <TextField
                {...params}
                error={!!errors.menuSectionIds}
                helperText={tCoupons("scope.itemHint")}
                label={tCoupons("menuSectionIds.label")}
                placeholder={tCoupons("menuSectionIds.placeholder")}
              />
            )}
            value={sectionOptions.filter(({ id }) =>
              menuSectionIds.includes(id),
            )}
          />
          <Autocomplete
            fullWidth
            getOptionKey={({ id }) => id}
            getOptionLabel={({ name }) => name}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            multiple
            onChange={(_, value) =>
              setValue(
                "menuItemIds",
                value.map(({ id }) => id),
                { shouldDirty: true, shouldValidate: isSubmitted },
              )
            }
            loading={catalogLoading}
            options={itemOptions}
            renderInput={(params) => (
              <TextField
                {...params}
                error={!!errors.menuItemIds}
                helperText={tCoupons("scope.itemHint")}
                label={tCoupons("menuItemIds.label")}
                placeholder={tCoupons("menuItemIds.placeholder")}
              />
            )}
            value={itemOptions.filter(({ id }) => menuItemIds.includes(id))}
          />
          <Autocomplete
            fullWidth
            getOptionKey={({ id }) => id}
            getOptionLabel={({ name }) => name}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            multiple
            onChange={(_, value) =>
              setValue(
                "requiredMenuSectionIds",
                value.map(({ id }) => id),
                { shouldDirty: true, shouldValidate: isSubmitted },
              )
            }
            loading={catalogLoading}
            options={requiredSectionOptions}
            renderInput={(params) => (
              <TextField
                {...params}
                helperText={tCoupons("requiredMenuSectionIds.hint")}
                label={`${tCoupons("requiredMenuSectionIds.label")} ${tCommon("optional")}`}
                placeholder={tCoupons("requiredMenuSectionIds.placeholder")}
              />
            )}
            value={requiredSectionOptions.filter(({ id }) =>
              requiredMenuSectionIds.includes(id),
            )}
          />
          <NumberSpinner
            clearable
            error={!!errors.maxDiscountedQuantity}
            fullWidth
            helperText={
              errors.maxDiscountedQuantity?.message ||
              tCoupons("maxDiscountedQuantity.hint")
            }
            label={`${tCoupons("maxDiscountedQuantity.label")} ${tCommon("optional")}`}
            max={MAX_DISCOUNTED_QUANTITY_MAX}
            min={1}
            onValueChange={(value) =>
              setValue(
                "maxDiscountedQuantity",
                value != null ? String(value) : "",
                { shouldDirty: true, shouldValidate: isSubmitted },
              )
            }
            placeholder={tCoupons("maxDiscountedQuantity.placeholder")}
            value={
              maxDiscountedQuantity !== ""
                ? Number(maxDiscountedQuantity)
                : null
            }
          />
        </>
      )}
      <StyledGrid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            fullWidth
            label={tCoupons("discountType.label")}
            onChange={(e) =>
              setValue(
                "discountType",
                e.target.value as CouponFormValues["discountType"],
                { shouldDirty: true, shouldValidate: isSubmitted },
              )
            }
            required
            select
            value={discountType}
          >
            {couponDiscountTypeValues.map((type) => (
              <MenuItem key={type} value={type}>
                {tCoupons(`discountType.${type}`)}
              </MenuItem>
            ))}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <NumericFormat
            allowNegative={false}
            customInput={TextField}
            decimalScale={2}
            error={!!errors.discountValue}
            fullWidth
            helperText={errors.discountValue?.message}
            isAllowed={({ floatValue }) =>
              floatValue === undefined || floatValue <= 99999999.99
            }
            label={tCoupons("discountValue.label")}
            name="discountValue"
            onValueChange={({ value }) =>
              setValue("discountValue", value, {
                shouldDirty: true,
                shouldValidate: isSubmitted,
              })
            }
            placeholder={tCoupons("discountValue.placeholder")}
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
            value={discountValue}
            valueIsNumericString
          />
        </Grid>
      </StyledGrid>
      <NumericFormat
        allowNegative={false}
        customInput={TextField}
        decimalScale={2}
        error={!!errors.minSubtotal}
        fullWidth
        helperText={errors.minSubtotal?.message}
        isAllowed={({ floatValue }) =>
          floatValue === undefined || floatValue <= 99999999.99
        }
        label={`${tCoupons("minSubtotal.label")} ${tCommon("optional")}`}
        name="minSubtotal"
        onValueChange={({ value }) =>
          setValue("minSubtotal", value, {
            shouldDirty: true,
            shouldValidate: isSubmitted,
          })
        }
        placeholder={tCoupons("minSubtotal.placeholder")}
        slotProps={{
          input: {
            endAdornment: (
              <InputAdornment position="end">{currency}</InputAdornment>
            ),
          },
        }}
        thousandSeparator=","
        value={minSubtotal}
        valueIsNumericString
      />
      {!isTreat && (
        <StyledGrid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <NumberSpinner
              clearable
              error={!!errors.totalLimit}
              fullWidth
              helperText={errors.totalLimit?.message}
              label={`${tCoupons("totalLimit.label")} ${tCommon("optional")}`}
              max={TOTAL_LIMIT_MAX}
              min={1}
              onValueChange={(value) =>
                setValue("totalLimit", value != null ? String(value) : "", {
                  shouldDirty: true,
                  shouldValidate: isSubmitted,
                })
              }
              placeholder={tCoupons("totalLimit.placeholder")}
              value={totalLimit !== "" ? Number(totalLimit) : null}
            />
          </Grid>
          {!partnerId && (
            <Grid size={{ xs: 12, sm: 6 }}>
              <NumberSpinner
                clearable
                error={!!errors.perUserLimit}
                fullWidth
                helperText={
                  errors.perUserLimit?.message || tCoupons("perUserLimit.hint")
                }
                label={`${tCoupons("perUserLimit.label")} ${tCommon("optional")}`}
                max={PER_USER_LIMIT_MAX}
                min={1}
                onValueChange={(value) => {
                  setValue("perUserLimit", value != null ? String(value) : "", {
                    shouldDirty: true,
                    shouldValidate: isSubmitted,
                  });
                  // 每人上限僅會員可用：設定後強制關閉公開
                  if (value != null)
                    setValue("isPublic", false, { shouldDirty: true });
                }}
                placeholder={tCoupons("perUserLimit.placeholder")}
                value={perUserLimit !== "" ? Number(perUserLimit) : null}
              />
            </Grid>
          )}
        </StyledGrid>
      )}
      {!partnerId && (
        <StyledGrid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <NumberSpinner
              clearable
              error={!!errors.pointsCost}
              fullWidth
              helperText={
                errors.pointsCost?.message || tCoupons("pointsCost.hint")
              }
              label={`${tCoupons("pointsCost.label")} ${tCommon("optional")}`}
              max={POINTS_COST_MAX}
              min={1}
              onValueChange={(value) =>
                setValue("pointsCost", value != null ? String(value) : "", {
                  shouldDirty: true,
                  shouldValidate: isSubmitted,
                })
              }
              placeholder={tCoupons("pointsCost.placeholder")}
              value={pointsCost !== "" ? Number(pointsCost) : null}
            />
          </Grid>
        </StyledGrid>
      )}
      <StyledGrid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <DateTimePicker
            label={`${tCoupons("validFrom.label")} ${tCommon("optional")}`}
            maxDateTime={
              validThroughDate?.isValid() ? validThroughDate : undefined
            }
            slotProps={{
              field: { clearable: true },
              textField: {
                error: !!errors.validFrom,
                fullWidth: true,
                helperText: errors.validFrom?.message,
              },
            }}
            timezone={PLATFORM_TIMEZONE}
            value={validFromDate}
            onChange={(date) =>
              setValue(
                "validFrom",
                !date
                  ? ""
                  : date.isValid()
                    ? date.startOf("minute").toISOString()
                    : "Invalid Date",
                {
                  shouldDirty: true,
                  shouldValidate: isSubmitted,
                },
              )
            }
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <DateTimePicker
            label={`${tCoupons("validUntil.label")} ${tCommon("optional")}`}
            minDateTime={validFromDate?.isValid() ? validFromDate : undefined}
            slotProps={{
              field: { clearable: true },
              textField: {
                error: !!errors.validThrough,
                fullWidth: true,
                helperText: errors.validThrough?.message,
              },
            }}
            timezone={PLATFORM_TIMEZONE}
            value={validThroughDate}
            onChange={(date) =>
              setValue(
                "validThrough",
                !date
                  ? ""
                  : date.isValid()
                    ? date.startOf("minute").toISOString()
                    : "Invalid Date",
                {
                  shouldDirty: true,
                  shouldValidate: isSubmitted,
                },
              )
            }
          />
        </Grid>
      </StyledGrid>
      {!partnerId && (
        <>
          <StyledGrid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                disabled={isPointsRedeem}
                fullWidth
                helperText={
                  isPointsRedeem
                    ? tCoupons("pointsCost.exclusiveHint")
                    : tCoupons(`issueTrigger.hint.${issueTrigger}`)
                }
                label={tCoupons("issueTrigger.label")}
                onChange={(e) =>
                  setValue(
                    "issueTrigger",
                    e.target.value as CouponFormValues["issueTrigger"],
                    { shouldDirty: true, shouldValidate: isSubmitted },
                  )
                }
                select
                value={isPointsRedeem ? "none" : issueTrigger}
              >
                {issueTriggerOptions
                  .filter((value) => !isManagedElsewhere(value))
                  .map((value) => (
                    <MenuItem key={value} value={value}>
                      {tCoupons(`issueTrigger.${value}`)}
                    </MenuItem>
                  ))}
              </TextField>
            </Grid>
            {issueTrigger === "spend" && !isPointsRedeem && (
              <Grid size={{ xs: 12, sm: 6 }}>
                <NumericFormat
                  allowNegative={false}
                  customInput={TextField}
                  decimalScale={2}
                  error={!!errors.issueMinSpend}
                  fullWidth
                  helperText={errors.issueMinSpend?.message}
                  isAllowed={({ floatValue }) =>
                    floatValue === undefined || floatValue <= 99999999.99
                  }
                  label={tCoupons("issueMinSpend.label")}
                  name="issueMinSpend"
                  onValueChange={({ value }) =>
                    setValue("issueMinSpend", value, {
                      shouldDirty: true,
                      shouldValidate: isSubmitted,
                    })
                  }
                  placeholder={tCoupons("issueMinSpend.placeholder")}
                  required
                  slotProps={{
                    input: {
                      endAdornment: (
                        <InputAdornment position="end">
                          {currency}
                        </InputAdornment>
                      ),
                    },
                  }}
                  thousandSeparator=","
                  value={issueMinSpend}
                  valueIsNumericString
                />
              </Grid>
            )}
          </StyledGrid>
          <FormControl>
            <StyledFormControlLabel
              control={
                <Switch
                  checked={isActive}
                  onChange={(_, checked) =>
                    setValue("isActive", checked, { shouldDirty: true })
                  }
                />
              }
              label={tCoupons("isActive.label")}
            />
            <FormHelperText>{tCoupons("isActive.helperText")}</FormHelperText>
          </FormControl>
          <FormControl>
            <StyledFormControlLabel
              control={
                <Switch
                  checked={isClaimable && !isPointsRedeem}
                  disabled={isPointsRedeem}
                  onChange={(_, checked) =>
                    setValue("isClaimable", checked, { shouldDirty: true })
                  }
                />
              }
              label={tCoupons("isClaimable.label")}
            />
            <FormHelperText>
              {isPointsRedeem
                ? tCoupons("pointsCost.exclusiveHint")
                : tCoupons("isClaimable.helperText")}
            </FormHelperText>
          </FormControl>
          <FormControl>
            <StyledFormControlLabel
              control={
                <Switch
                  checked={isPublic && !isPointsRedeem && !hasPerUserLimit}
                  disabled={isPointsRedeem || hasPerUserLimit}
                  onChange={(_, checked) =>
                    setValue("isPublic", checked, { shouldDirty: true })
                  }
                />
              }
              label={tCoupons("isPublic.label")}
            />
            <FormHelperText>
              {isPointsRedeem
                ? tCoupons("pointsCost.exclusiveHint")
                : hasPerUserLimit
                  ? tCoupons("isPublic.exclusiveHint")
                  : issueTrigger === "none" && !isClaimable
                    ? tCoupons("isPublic.helperText")
                    : tCoupons("isPublic.walletOnlyHelperText")}
            </FormHelperText>
          </FormControl>
        </>
      )}
      {!isTreat && (
        <FormControl>
          <StyledFormControlLabel
            control={
              <Switch
                checked={newCustomerOnly && !isIssuedAfterPurchase}
                disabled={isIssuedAfterPurchase}
                onChange={(_, checked) =>
                  setValue("newCustomerOnly", checked, { shouldDirty: true })
                }
              />
            }
            label={tCoupons("newCustomerOnly.label")}
          />
          <FormHelperText>
            {tCoupons(
              isIssuedAfterPurchase
                ? "newCustomerOnly.exclusiveHint"
                : "newCustomerOnly.helperText",
            )}
          </FormHelperText>
        </FormControl>
      )}
    </FormBox>
  );
};

export default CouponDialog;
