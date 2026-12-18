"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { NumericFormat } from "react-number-format";
import useSWR from "swr";

import { type CouponFormValues, useCouponFormSchema } from "../definitions";

import ErrorAlert from "@/components/ErrorAlert";
import FormBox from "@/components/FormBox";
import NumberSpinner from "@/components/NumberSpinner";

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

import { useDialogStore } from "@/providers/dialog-store-provider";

import {
  couponDiscountTypeValues,
  couponIssueTriggerValues,
  couponScopeValues,
} from "@/types/api";
import type { Coupon, CreateCouponDto } from "@/types/coupons";
import type { OrderMenu } from "@/types/menus";
import type { OrganizationResponse } from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { getOrganizationLabel } from "@/utils/organizations";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const MAX_DISCOUNTED_QUANTITY_MAX = 9999;
const PER_USER_LIMIT_MAX = 9999;
const POINTS_COST_MAX = 100000;
const TOTAL_LIMIT_MAX = 1000000;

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

interface CouponDialogProps {
  coupon: Coupon | null;
  mutate: () => void;
  organizations: OrganizationResponse[];
}

const CouponDialog = ({ coupon, mutate, organizations }: CouponDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tCoupons = useTranslations("coupons");

  const couponFormSchema = useCouponFormSchema(coupon ?? undefined);
  const {
    control,
    formState: { errors, isSubmitted },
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

  // 品項券限定單一店家：菜單依所選店家載入（品項 ID 各店不同）
  const itemOrganizationId =
    scope === "item" ? applicableOrganizationIds[0] || "" : "";
  const {
    data: menu = null,
    error: menuError,
    isLoading: menuLoading,
    mutate: mutateMenu,
  } = useSWR<OrderMenu | null>(
    itemOrganizationId
      ? `/api/organizations/${itemOrganizationId}/order-menu?lang=${locale}`
      : null,
  );

  const toUnlistedName = (name: string) =>
    menuLoading || menuError ? name : tCoupons("notOnOrderMenu", { name });
  const sectionOptions = withUnlistedOptions(
    menu?.sections || [],
    menuSectionIds,
    coupon?.menuSectionIds,
    coupon?.menuSectionNames,
    toUnlistedName,
  );
  const requiredSectionOptions = withUnlistedOptions(
    menu?.sections || [],
    requiredMenuSectionIds,
    null,
    null,
    toUnlistedName,
  );
  const itemOptions = withUnlistedOptions(
    (menu?.sections || []).flatMap(({ menuItems }) => menuItems),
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

      const body: CreateCouponDto = {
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
        perUserLimit: values.perUserLimit ? Number(values.perUserLimit) : null,
        pointsCost: values.pointsCost ? Number(values.pointsCost) : null,
        scope: values.scope,
        totalLimit: values.totalLimit ? Number(values.totalLimit) : null,
        validFrom: values.validFrom || null,
        validThrough: values.validThrough || null,
      };

      await fetcher(coupon ? `/api/coupons/${coupon.id}` : "/api/coupons", {
        method: coupon ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      enqueueSnackbar(
        tCoupons(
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
        onChange={(e) => {
          const value = e.target.value as CouponFormValues["scope"];
          // 品項券限定單一店家
          if (
            value === "item" &&
            !(
              applicableOrganizationIds.length === 1 &&
              storeOptions.some(({ id }) => id === applicableOrganizationIds[0])
            )
          )
            setValue("applicableOrganizationIds", []);
          setValue("scope", value, { shouldValidate: isSubmitted });
        }}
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
      {scope === "order" && (
        <Autocomplete
          fullWidth
          getOptionLabel={({ name }) => name}
          isOptionEqualToValue={(option, value) => option.id === value.id}
          multiple
          onChange={(_, value) => {
            const addedAll = value[value.length - 1]?.id === "";
            setValue(
              "applicableOrganizationIds",
              addedAll ? [] : value.map(({ id }) => id).filter(Boolean),
              { shouldValidate: isSubmitted },
            );
            setValue("menuItemIds", []);
            setValue("menuSectionIds", []);
            setValue("requiredMenuSectionIds", []);
          }}
          getOptionDisabled={({ disabled }) => disabled}
          options={organizationOptions}
          renderInput={(params) => (
            <TextField
              {...params}
              label={tCoupons("organizationScope.label")}
              placeholder={tCoupons("applicableOrganizationIds.placeholder")}
            />
          )}
          value={
            applicableOrganizationIds.length
              ? organizationOptions.filter(({ id }) =>
                  applicableOrganizationIds.includes(id),
                )
              : [allOrganizationsOption]
          }
        />
      )}
      {scope === "item" && (
        <>
          <Autocomplete
            fullWidth
            getOptionLabel={({ name }) => name}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            onChange={(_, value) => {
              setValue("applicableOrganizationIds", value ? [value.id] : [], {
                shouldValidate: isSubmitted,
              });
              // 品項 ID 各店不同：換店家後清空已選品項
              setValue("menuItemIds", []);
              setValue("menuSectionIds", []);
              setValue("requiredMenuSectionIds", []);
            }}
            getOptionDisabled={({ disabled }) => disabled}
            options={storeOptions}
            renderInput={(params) => (
              <TextField
                {...params}
                error={!!errors.applicableOrganizationIds}
                helperText={
                  errors.applicableOrganizationIds?.message ||
                  tCoupons("applicableOrganizationIds.itemHint")
                }
                label={tCoupons("applicableOrganizationIds.label")}
                placeholder={tCoupons("applicableOrganizationIds.placeholder")}
                required
              />
            )}
            value={
              storeOptions.find(
                ({ id }) => id === applicableOrganizationIds[0],
              ) || null
            }
          />
          {menuError && <ErrorAlert onRetry={() => mutateMenu()} />}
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
                { shouldValidate: isSubmitted },
              )
            }
            loading={menuLoading}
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
                { shouldValidate: isSubmitted },
              )
            }
            loading={menuLoading}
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
                { shouldValidate: isSubmitted },
              )
            }
            loading={menuLoading}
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
                { shouldValidate: isSubmitted },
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
                { shouldValidate: isSubmitted },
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
              setValue("discountValue", value, { shouldValidate: isSubmitted })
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
          setValue("minSubtotal", value, { shouldValidate: isSubmitted })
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
                shouldValidate: isSubmitted,
              })
            }
            placeholder={tCoupons("totalLimit.placeholder")}
            value={totalLimit !== "" ? Number(totalLimit) : null}
          />
        </Grid>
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
                shouldValidate: isSubmitted,
              });
              // 每人上限僅會員可用：設定後強制關閉公開
              if (value != null) setValue("isPublic", false);
            }}
            placeholder={tCoupons("perUserLimit.placeholder")}
            value={perUserLimit !== "" ? Number(perUserLimit) : null}
          />
        </Grid>
      </StyledGrid>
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
                shouldValidate: isSubmitted,
              })
            }
            placeholder={tCoupons("pointsCost.placeholder")}
            value={pointsCost !== "" ? Number(pointsCost) : null}
          />
        </Grid>
      </StyledGrid>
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
                  shouldValidate: isSubmitted,
                },
              )
            }
          />
        </Grid>
      </StyledGrid>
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
                { shouldValidate: isSubmitted },
              )
            }
            select
            value={isPointsRedeem ? "none" : issueTrigger}
          >
            {issueTriggerOptions.map((value) => (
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
                  shouldValidate: isSubmitted,
                })
              }
              placeholder={tCoupons("issueMinSpend.placeholder")}
              required
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">{currency}</InputAdornment>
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
              onChange={(_, checked) => setValue("isActive", checked)}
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
              onChange={(_, checked) => setValue("isClaimable", checked)}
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
              onChange={(_, checked) => setValue("isPublic", checked)}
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
    </FormBox>
  );
};

export default CouponDialog;
