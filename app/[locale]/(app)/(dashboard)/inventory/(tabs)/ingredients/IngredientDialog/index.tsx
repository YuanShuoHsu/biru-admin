"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { NumericFormat } from "react-number-format";

import {
  useIngredientFormSchema,
  type IngredientFormInput,
  type IngredientFormOutput,
} from "./definitions";
import IngredientLabelFields from "./IngredientLabelFields";

import FormBox from "@/components/FormBox";
import LocalizedTextFields from "@/components/LocalizedTextFields";
import NumberSpinner from "@/components/NumberSpinner";
import UploadAvatars from "@/components/UploadAvatars";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  BASE_UNIT_CODES,
  PIECE_UNIT_TEXT_MAX_LENGTH,
  SHELF_LIFE_DAYS_MAX,
  UNIT_FACTORS,
  unitCodeOptionsOf,
} from "@/constants/inventory";

import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useServerSearchOptions } from "@/hooks/useServerSearchOptions";
import { useUploadAvatarSrc } from "@/hooks/useUploadAvatarSrc";

import { apiClient } from "@/lib/api-client";

import {
  Alert,
  Autocomplete,
  Checkbox,
  CircularProgress,
  FormControl,
  FormControlLabel,
  FormHelperText,
  Grid,
  MenuItem,
  TextField,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  CreateIngredientDto,
  Ingredient,
  Recipe,
  Supplier,
  UnitCode,
} from "@/types/inventory";

import { getErrorMessage } from "@/utils/errors";
import { uploadImage } from "@/utils/images";
import {
  formatUnitPriceOf,
  maxPackages,
  toBaseQuantity,
  toPackages,
} from "@/utils/ingredients";
import { localize, toLocalizedFormValue } from "@/utils/locale";

const INGREDIENT_IMAGE_KEY = "ingredient-image";

type RecipeOption = Pick<
  Recipe,
  "id" | "name" | "recipeYieldQuantity" | "recipeYieldUnitCode"
>;
type SupplierOption = Pick<Supplier, "id" | "name">;

const StyledGrid = styled(Grid)({
  width: "100%",
});

const StyledFormControlLabel = styled(FormControlLabel)({
  alignSelf: "flex-start",
});

const StyledTextField = styled(TextField)(({ theme }) => ({
  [theme.breakpoints.up("sm")]: {
    marginTop: theme.spacing(3.75),
  },
}));

interface IngredientDialogProps {
  canRecordTransaction: boolean;
  canViewPurchasing: boolean;
  canWrite: boolean;
  currency: string;
  ingredient: Ingredient | null;
  mutate: () => void;
  organizationSlug: string;
}

const IngredientDialog = ({
  canRecordTransaction,
  canViewPurchasing,
  canWrite,
  currency,
  ingredient,
  mutate,
  organizationSlug,
}: IngredientDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const formatMoney = useFormatMoney();
  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const imageSrc = useUploadAvatarSrc(
    INGREDIENT_IMAGE_KEY,
    ingredient?.imageUrl || null,
  );

  const savedPackageBaseQuantity = ingredient?.recipeId
    ? 1
    : ingredient?.packageBaseQuantity;

  const initialStock =
    savedPackageBaseQuantity && ingredient?.inventoryLevel
      ? String(
          toPackages(
            Number(ingredient.inventoryLevel),
            Number(savedPackageBaseQuantity),
          ),
        )
      : "";

  const initialLowStockThreshold =
    ingredient?.lowStockThreshold && savedPackageBaseQuantity
      ? String(
          toPackages(
            Number(ingredient.lowStockThreshold),
            Number(savedPackageBaseQuantity),
          ),
        )
      : "";

  const savedUnlimited = !!ingredient?.unlimitedStock;
  const editable = !ingredient || canWrite;
  const stockEditable = !ingredient || canRecordTransaction;
  const initialUnitCode =
    ingredient?.eligibleQuantityUnitCode ?? ingredient?.unitCode;
  const unitCodes = unitCodeOptionsOf(initialUnitCode);
  const ingredientFormSchema = useIngredientFormSchema(
    canViewPurchasing,
    savedUnlimited && canRecordTransaction,
    stockEditable,
    editable,
    unitCodes,
    ingredient?.unitCode,
  );
  const {
    control,
    formState: { dirtyFields, errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<IngredientFormInput, unknown, IngredientFormOutput>({
    defaultValues: {
      allergens: ingredient?.allergens ?? [],
      beefOrigins: ingredient?.animalOrigins?.beef ?? [],
      brand: ingredient?.brand || "",
      containsEgg: ingredient?.containsEgg ?? false,
      containsFivePungent: ingredient?.containsFivePungent ?? false,
      containsMeat: ingredient?.containsMeat ?? false,
      containsMilk: ingredient?.containsMilk ?? false,
      eligibleQuantity: ingredient?.eligibleQuantity || "",
      geneticallyModified: ingredient?.geneticallyModified ?? false,
      inventoryLevel: initialStock,
      inventoryLevelUnitText: ingredient?.inventoryLevelUnitText || "",
      labelsConfirmed: ingredient?.labelsConfirmed ?? false,
      note: ingredient?.note || "",
      openedShelfLifeDays: String(ingredient?.openedShelfLifeDays ?? ""),
      pieceUnitText: toLocalizedFormValue(ingredient?.pieceUnitText),
      pieceWeight: ingredient?.pieceWeight || "",
      porkOrigins: ingredient?.animalOrigins?.pork ?? [],
      shelfLifeDays: String(ingredient?.shelfLifeDays ?? ""),
      transactionNote: "",
      lowStockThreshold: initialLowStockThreshold,
      price: ingredient?.price || "",
      recipeId: ingredient?.recipeId || "",
      url: ingredient?.url || "",
      name: ingredient?.name || {},
      supplierId: ingredient?.supplierId || "",
      unitCode: initialUnitCode || "",
      unlimitedStock: ingredient?.unlimitedStock ?? false,
    },
    resolver: zodResolver(ingredientFormSchema),
  });

  const eligibleQuantity = useWatch({ control, name: "eligibleQuantity" });
  const inventoryLevel = useWatch({ control, name: "inventoryLevel" });
  const lowStockThreshold = useWatch({ control, name: "lowStockThreshold" });
  const openedShelfLifeDays = useWatch({
    control,
    name: "openedShelfLifeDays",
  });
  const pieceUnitText = useWatch({ control, name: "pieceUnitText" });
  const pieceWeight = useWatch({ control, name: "pieceWeight" });
  const price = useWatch({ control, name: "price" });
  const recipeId = useWatch({ control, name: "recipeId" });
  const shelfLifeDays = useWatch({ control, name: "shelfLifeDays" });
  const name = useWatch({ control, name: "name" });
  const unitCode = useWatch({ control, name: "unitCode" });
  const unlimitedStock = useWatch({ control, name: "unlimitedStock" });

  const packageUnitCode = unitCodes.find((unit) => unit === unitCode) ?? null;
  const baseUnitCode = packageUnitCode && BASE_UNIT_CODES[packageUnitCode];
  const unitChanged =
    !!ingredient && !!baseUnitCode && baseUnitCode !== ingredient.unitCode;
  const baseQuantity =
    (recipeId ? 1 : Number(eligibleQuantity)) *
    (packageUnitCode ? UNIT_FACTORS[packageUnitCode] : 0);
  const unitCostHint =
    baseQuantity > 0 && Number(price) > 0 && baseUnitCode
      ? formatUnitPriceOf(
          Number(price) / baseQuantity,
          { priceCurrency: currency, unitCode: baseUnitCode },
          { format, formatMoney, tCommon, tInventory },
        )
      : "";

  // 比照列表：無庫存優先於低庫存，且不受警示量是否設定影響
  const stockNote =
    baseQuantity > 0 && inventoryLevel
      ? Number(inventoryLevel) <= 0
        ? tInventory("ingredients.outOfStock")
        : Number(lowStockThreshold) > 0 &&
            Number(inventoryLevel) <= Number(lowStockThreshold)
          ? tInventory("ingredients.lowStock")
          : null
      : null;

  const packageHint = (packages?: string, delta = 0, extra: string[] = []) => {
    if (!baseQuantity || !baseUnitCode) {
      return tInventory("ingredients.packageRequired");
    }

    const unit = tInventory(`units.${baseUnitCode}`);
    const notes = [
      ...(delta
        ? [
            // 一份等於一個基準單位時份數差與量差會是同一個數字，只印一次
            ...(baseQuantity === 1
              ? []
              : [
                  format.number(toPackages(delta, baseQuantity), {
                    signDisplay: "exceptZero",
                  }),
                ]),
            `${format.number(delta, { signDisplay: "exceptZero" })} ${unit}`,
          ]
        : []),
      ...extra,
    ];

    if (!Number(packages) && !notes.length) {
      return "";
    }

    const amount = `${format.number(toBaseQuantity(Number(packages) || 0, baseQuantity))} ${unit}`;

    return notes.length
      ? `${amount}${tCommon("parenthesisOpen")}${notes.join(tCommon("delimiter"))}${tCommon("parenthesisClose")}`
      : amount;
  };

  const unitField = recipeId
    ? "ingredients.unitCode"
    : "ingredients.eligibleQuantityUnitCode";

  const [supplier, setSupplier] = useState<SupplierOption | null>(
    ingredient?.supplierId
      ? { id: ingredient.supplierId, name: ingredient.supplierName ?? "" }
      : null,
  );
  const [recipe, setRecipe] = useState<RecipeOption | null>(
    ingredient?.recipeId
      ? { id: ingredient.recipeId, name: ingredient.recipeName ?? {} }
      : null,
  );
  const recipeSearch = useServerSearchOptions(
    editable
      ? `/api/organizations/${organizationSlug}/recipes?hasMenuItem=false`
      : null,
    recipe ? [recipe] : [],
  );

  const supplierSearch = useServerSearchOptions(
    canViewPurchasing && editable
      ? `/api/organizations/${organizationSlug}/suppliers`
      : null,
    supplier ? [supplier] : [],
  );

  // 只認使用者親手改過的份數。改包裝內容量會讓同一個份數換算出不同的基準單位量，
  // 拿換算結果比對會把「只改了規格」誤判成盤點
  const toStockPayload = (packages?: string) =>
    !unitChanged && !savedUnlimited && packages === initialStock
      ? null
      : packages && baseQuantity > 0
        ? String(toBaseQuantity(Number(packages), baseQuantity))
        : null;

  const stockPayload = unlimitedStock ? null : toStockPayload(inventoryLevel);
  const stockDelta =
    ingredient && !unitChanged && stockPayload != null
      ? Number(stockPayload) - Number(ingredient.inventoryLevel)
      : 0;
  const lowStockThresholdDelta =
    ingredient &&
    !unitChanged &&
    lowStockThreshold &&
    baseQuantity > 0 &&
    lowStockThreshold !== initialLowStockThreshold
      ? toBaseQuantity(Number(lowStockThreshold), baseQuantity) -
        Number(ingredient.lowStockThreshold)
      : 0;
  // 新增時開帳量為 0 不會產生帳本，異動備註沒有可掛的交易，填了會被丟掉
  const stockChanged = ingredient
    ? stockPayload != null &&
      (savedUnlimited ||
        unitChanged ||
        Number(stockPayload) !== Number(ingredient.inventoryLevel))
    : Number(stockPayload) > 0;

  const action = ingredient
    ? "ingredients.actions.updateIngredient"
    : "ingredients.actions.createIngredient";

  const resetStockOnUnitChange = (nextUnitCode: UnitCode) => {
    const changing =
      !!ingredient && BASE_UNIT_CODES[nextUnitCode] !== ingredient.unitCode;
    if (changing === unitChanged) return;

    const recounting = changing || (savedUnlimited && !unlimitedStock);
    setValue("inventoryLevel", recounting ? "" : initialStock);
    setValue("lowStockThreshold", changing ? "" : initialLowStockThreshold, {
      shouldDirty: true,
    });
  };

  const onSubmitHandler = async (values: IngredientFormOutput) => {
    // 只能盤點的員工改不了規格，直接寫帳本；規格與庫存一起送才需要後端的同一個交易
    if (ingredient && !editable) {
      if (stockPayload == null) {
        closeDialog();

        return;
      }

      await submit(() =>
        apiClient.POST(
          "/api/ingredients/{ingredientId}/inventory-transactions",
          {
            params: { path: { ingredientId: ingredient.id } },
            body: {
              inventoryLevel: stockPayload,
              note: values.transactionNote || null,
            },
          },
        ),
      );

      return;
    }

    const sourced = !!values.recipeId;
    const hasPieces =
      !!values.pieceWeight && BASE_UNIT_CODES[values.unitCode] === "GRM";
    const animalOrigins = {
      ...(values.porkOrigins.length && { pork: values.porkOrigins }),
      ...(values.beefOrigins.length && { beef: values.beefOrigins }),
    };

    const body: Omit<CreateIngredientDto, "unitCode"> = {
      name: values.name,
      brand: values.brand || null,
      // 自製半成品的標示由來源食譜推算，送出非預設值會被 API 拒絕
      allergens: sourced ? [] : values.allergens,
      animalOrigins:
        !sourced && Object.keys(animalOrigins).length ? animalOrigins : null,
      containsEgg: !sourced && values.containsEgg,
      containsFivePungent: !sourced && values.containsFivePungent,
      containsMeat: !sourced && values.containsMeat,
      containsMilk: !sourced && values.containsMilk,
      geneticallyModified: !sourced && values.geneticallyModified,
      labelsConfirmed: !sourced && values.labelsConfirmed,
      ...(!values.recipeId && {
        eligibleQuantity: values.eligibleQuantity,
        eligibleQuantityUnitCode: values.unitCode,
        openedShelfLifeDays: values.openedShelfLifeDays
          ? Number(values.openedShelfLifeDays)
          : null,
        price: values.price,
        shelfLifeDays: values.shelfLifeDays
          ? Number(values.shelfLifeDays)
          : null,
        supplierId: values.supplierId || null,
      }),
      recipeId: values.recipeId || null,
      lowStockThreshold:
        !unitChanged && values.lowStockThreshold === initialLowStockThreshold
          ? (ingredient?.lowStockThreshold ?? null)
          : values.lowStockThreshold && baseQuantity > 0
            ? String(
                toBaseQuantity(Number(values.lowStockThreshold), baseQuantity),
              )
            : null,
      inventoryLevel: stockPayload,
      inventoryLevelUnitText: values.inventoryLevelUnitText || null,
      note: values.note || null,
      pieceUnitText: hasPieces ? values.pieceUnitText : null,
      pieceWeight: hasPieces ? values.pieceWeight : null,
      ...(stockChanged && {
        transactionNote: values.transactionNote || null,
      }),
      unlimitedStock: values.unlimitedStock,
      url: values.url || null,
    };

    const baseUnit = BASE_UNIT_CODES[values.unitCode];
    const imageChanged = imageSrc !== (ingredient?.imageUrl || null);

    const changes = {
      ...(dirtyFields.name && { name: body.name }),
      ...(dirtyFields.brand && { brand: body.brand }),
      ...(dirtyFields.allergens && { allergens: body.allergens }),
      ...((dirtyFields.beefOrigins || dirtyFields.porkOrigins) && {
        animalOrigins: body.animalOrigins,
      }),
      ...(dirtyFields.containsEgg && { containsEgg: body.containsEgg }),
      ...(dirtyFields.containsFivePungent && {
        containsFivePungent: body.containsFivePungent,
      }),
      ...(dirtyFields.containsMeat && { containsMeat: body.containsMeat }),
      ...(dirtyFields.containsMilk && { containsMilk: body.containsMilk }),
      ...(dirtyFields.geneticallyModified && {
        geneticallyModified: body.geneticallyModified,
      }),
      ...(dirtyFields.labelsConfirmed && {
        labelsConfirmed: body.labelsConfirmed,
      }),
      ...((dirtyFields.recipeId ||
        dirtyFields.eligibleQuantity ||
        dirtyFields.unitCode) && {
        eligibleQuantity: body.eligibleQuantity,
        eligibleQuantityUnitCode: body.eligibleQuantityUnitCode,
      }),
      ...(dirtyFields.openedShelfLifeDays && {
        openedShelfLifeDays: body.openedShelfLifeDays,
      }),
      ...((dirtyFields.pieceUnitText ||
        dirtyFields.pieceWeight ||
        unitChanged) && {
        pieceUnitText: body.pieceUnitText,
        pieceWeight: body.pieceWeight,
      }),
      ...(dirtyFields.price && { price: body.price }),
      ...(dirtyFields.shelfLifeDays && { shelfLifeDays: body.shelfLifeDays }),
      ...(dirtyFields.supplierId && { supplierId: body.supplierId }),
      ...(dirtyFields.recipeId && { recipeId: body.recipeId }),
      ...((dirtyFields.lowStockThreshold || unitChanged) && {
        lowStockThreshold: body.lowStockThreshold,
      }),
      ...(stockPayload != null && { inventoryLevel: stockPayload }),
      // 數量以開啟時的單位換算，要帶單位，別人換過單位時 API 才會拒絕；
      // 既有的毫升食材沒改單位時不送，API 不再接受 MLT
      ...((dirtyFields.recipeId ||
        dirtyFields.eligibleQuantity ||
        dirtyFields.unitCode ||
        dirtyFields.lowStockThreshold ||
        stockPayload != null) &&
        baseUnit !== "MLT" && { unitCode: baseUnit }),
      ...(dirtyFields.inventoryLevelUnitText && {
        inventoryLevelUnitText: body.inventoryLevelUnitText,
      }),
      ...(dirtyFields.note && { note: body.note }),
      ...(stockChanged && { transactionNote: body.transactionNote }),
      ...(dirtyFields.unlimitedStock && {
        unlimitedStock: body.unlimitedStock,
      }),
      ...(dirtyFields.url && { url: body.url }),
    };

    if (ingredient && !imageChanged && !Object.keys(changes).length) {
      closeDialog();

      return;
    }

    await submit(async () => {
      if (imageChanged) {
        body.image =
          imageSrc &&
          (await uploadImage(
            `/api/organizations/${organizationSlug}/images/ingredient`,
            imageSrc,
          ));
      }

      return ingredient
        ? apiClient.PATCH("/api/ingredients/{ingredientId}", {
            params: { path: { ingredientId: ingredient.id } },
            body: {
              ...changes,
              ...(imageChanged && { image: body.image }),
            } as typeof body,
          })
        : apiClient.POST("/api/organizations/{organizationSlug}/ingredients", {
            params: { path: { organizationSlug } },
            body: {
              ...body,
              unitCode: baseUnit as CreateIngredientDto["unitCode"],
            },
          });
    });
  };

  const submit = async (request: () => Promise<unknown>) => {
    try {
      setDialog({ confirmLoading: true });

      await request();

      enqueueSnackbar(
        tInventory(`${action}.success`, {
          name: localize(name || {}, locale),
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
    <FormBox id="ingredient-form" onSubmit={onSubmit}>
      <UploadAvatars
        aspectRatio="16/9"
        disabled={!editable}
        fullWidth
        initialSrc={ingredient?.imageUrl || null}
        shape="square"
        uploadKey={INGREDIENT_IMAGE_KEY}
      />
      <LocalizedTextFields
        fields={(lang) => [
          {
            disabled: !editable,
            error: !!errors.name?.[lang],
            fullWidth: true,
            helperText: errors.name?.[lang]?.message,
            label: tInventory("ingredients.name.label"),
            onChange: (event) =>
              setValue(
                "name",
                { ...name, [lang]: event.target.value },
                { shouldDirty: true },
              ),
            placeholder: tInventory("ingredients.name.placeholder"),
            required: true,
            value: name?.[lang] || "",
          },
        ]}
      />
      <TextField
        disabled={!editable}
        error={!!errors.brand}
        fullWidth
        helperText={errors.brand?.message}
        label={`${tInventory("ingredients.brand.label")} ${tCommon("optional")}`}
        placeholder={tInventory("ingredients.brand.placeholder")}
        {...register("brand")}
      />
      <Autocomplete
        {...recipeSearch}
        disabled={!editable}
        fullWidth
        getOptionDisabled={({ recipeYieldQuantity, recipeYieldUnitCode }) =>
          recipeYieldQuantity === null ||
          !recipeYieldUnitCode ||
          !unitCodes.includes(BASE_UNIT_CODES[recipeYieldUnitCode])
        }
        getOptionLabel={({ name }) => localize(name, locale)}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        onChange={(_, value) => {
          setRecipe(value);
          setValue("recipeId", value?.id ?? "", { shouldDirty: true });
          if (value?.recipeYieldUnitCode) {
            const yieldUnitCode = BASE_UNIT_CODES[value.recipeYieldUnitCode];
            resetStockOnUnitChange(yieldUnitCode);
            setValue("unitCode", yieldUnitCode, {
              shouldDirty: true,
              shouldValidate: isSubmitted,
            });
          }
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            helperText={tInventory("ingredients.recipeId.helperText")}
            label={`${tInventory("ingredients.recipeId.label")} ${tCommon("optional")}`}
            placeholder={tInventory("ingredients.recipeId.placeholder")}
            slotProps={{
              ...params.slotProps,
              input: {
                ...params.slotProps.input,
                endAdornment: (
                  <>
                    {recipeSearch.loading && (
                      <CircularProgress color="inherit" size={20} />
                    )}
                    {params.slotProps.input.endAdornment}
                  </>
                ),
              },
            }}
          />
        )}
        value={recipe}
      />
      {canViewPurchasing && !recipeId && (
        <NumericFormat
          allowNegative={false}
          customInput={TextField}
          decimalScale={2}
          disabled={!editable}
          error={!!errors.price}
          fullWidth
          helperText={errors.price?.message || unitCostHint}
          isAllowed={({ floatValue }) =>
            floatValue === undefined || floatValue <= 99999999.99
          }
          label={tInventory("ingredients.price.label")}
          onValueChange={({ value }) =>
            setValue("price", value, {
              shouldDirty: true,
              shouldValidate: isSubmitted,
            })
          }
          placeholder={tInventory("ingredients.price.placeholder")}
          required
          thousandSeparator=","
          value={price}
          valueIsNumericString
        />
      )}
      <StyledGrid container spacing={2}>
        {!recipeId && (
          <Grid size={{ xs: 12, sm: 6 }}>
            <NumericFormat
              allowNegative={false}
              customInput={TextField}
              decimalScale={3}
              disabled={!editable}
              error={!!errors.eligibleQuantity}
              fullWidth
              helperText={errors.eligibleQuantity?.message}
              isAllowed={({ floatValue }) =>
                floatValue === undefined || floatValue <= 999999999.999
              }
              label={tInventory("ingredients.eligibleQuantity.label")}
              onValueChange={({ value }) =>
                setValue("eligibleQuantity", value, {
                  shouldDirty: true,
                  shouldValidate: isSubmitted,
                })
              }
              placeholder={tInventory(
                "ingredients.eligibleQuantity.placeholder",
              )}
              required
              thousandSeparator=","
              value={eligibleQuantity}
              valueIsNumericString
            />
          </Grid>
        )}
        <Grid size={{ xs: 12, sm: recipeId ? 12 : 6 }}>
          <TextField
            disabled={!editable}
            error={!!errors.unitCode}
            fullWidth
            helperText={errors.unitCode?.message}
            label={tInventory(`${unitField}.label`)}
            required
            select
            slotProps={{
              inputLabel: { shrink: true },
              select: {
                displayEmpty: true,
                renderValue: (selected) => {
                  const value = unitCodes.find((unit) => unit === selected);

                  return value ? (
                    tInventory(`units.${value}`)
                  ) : (
                    <em>{tInventory(`${unitField}.placeholder`)}</em>
                  );
                },
              },
            }}
            value={unitCode}
            {...register("unitCode", {
              onChange: ({ target }) => resetStockOnUnitChange(target.value),
            })}
          >
            <MenuItem disabled value="">
              <em>{tInventory(`${unitField}.placeholder`)}</em>
            </MenuItem>
            {unitCodes.map((value) => (
              <MenuItem key={value} value={value}>
                {tInventory(`units.${value}`)}
              </MenuItem>
            ))}
          </TextField>
        </Grid>
      </StyledGrid>
      {unitChanged && (
        <Alert severity="warning">
          {tInventory("ingredients.unitCode.changeWarning")}
        </Alert>
      )}
      {!recipeId && (
        <StyledGrid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <NumberSpinner
              clearable
              disabled={!editable}
              error={!!errors.shelfLifeDays}
              fullWidth
              helperText={
                errors.shelfLifeDays?.message ||
                tInventory("ingredients.shelfLifeDays.helperText")
              }
              label={`${tInventory("ingredients.shelfLifeDays.label")} ${tCommon("optional")}`}
              max={SHELF_LIFE_DAYS_MAX}
              min={1}
              onValueChange={(value) =>
                setValue("shelfLifeDays", value != null ? String(value) : "", {
                  shouldDirty: true,
                  shouldValidate: isSubmitted,
                })
              }
              placeholder={tInventory("ingredients.shelfLifeDays.placeholder")}
              value={shelfLifeDays ? Number(shelfLifeDays) : null}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <NumberSpinner
              clearable
              disabled={!editable}
              error={!!errors.openedShelfLifeDays}
              fullWidth
              helperText={
                errors.openedShelfLifeDays?.message ||
                tInventory("ingredients.openedShelfLifeDays.helperText")
              }
              label={`${tInventory("ingredients.openedShelfLifeDays.label")} ${tCommon("optional")}`}
              max={SHELF_LIFE_DAYS_MAX}
              min={1}
              onValueChange={(value) =>
                setValue(
                  "openedShelfLifeDays",
                  value != null ? String(value) : "",
                  {
                    shouldDirty: true,
                    shouldValidate: isSubmitted,
                  },
                )
              }
              placeholder={tInventory(
                "ingredients.openedShelfLifeDays.placeholder",
              )}
              value={openedShelfLifeDays ? Number(openedShelfLifeDays) : null}
            />
          </Grid>
        </StyledGrid>
      )}
      {baseUnitCode === "GRM" && (
        <NumericFormat
          allowNegative={false}
          customInput={TextField}
          decimalScale={3}
          disabled={!editable}
          error={!!errors.pieceWeight}
          fullWidth
          helperText={
            errors.pieceWeight?.message ||
            tInventory("ingredients.pieceWeight.helperText")
          }
          isAllowed={({ floatValue }) =>
            floatValue === undefined || floatValue <= 999999999.999
          }
          label={`${tInventory("ingredients.pieceWeight.label")} ${tCommon("optional")}`}
          onValueChange={({ value }) =>
            setValue("pieceWeight", value, {
              shouldDirty: true,
              shouldValidate: isSubmitted,
            })
          }
          placeholder={tInventory("ingredients.pieceWeight.placeholder")}
          thousandSeparator=","
          value={pieceWeight}
          valueIsNumericString
        />
      )}
      {baseUnitCode === "GRM" && pieceWeight && (
        <LocalizedTextFields
          fields={(lang) => [
            {
              disabled: !editable,
              error: !!errors.pieceUnitText?.[lang],
              fullWidth: true,
              helperText: errors.pieceUnitText?.[lang]?.message,
              label: tInventory("ingredients.pieceUnitText.label"),
              onChange: (event) =>
                setValue(
                  "pieceUnitText",
                  { ...pieceUnitText, [lang]: event.target.value },
                  { shouldDirty: true },
                ),
              placeholder: tInventory("ingredients.pieceUnitText.placeholder"),
              required: true,
              slotProps: {
                htmlInput: { maxLength: PIECE_UNIT_TEXT_MAX_LENGTH },
              },
              value: pieceUnitText?.[lang] || "",
            },
          ]}
        />
      )}
      {recipeId ? (
        <Alert severity="info">
          {tInventory("ingredients.labels.derivedFromRecipe")}
        </Alert>
      ) : (
        <IngredientLabelFields
          control={control}
          disabled={!editable}
          setValue={setValue}
        />
      )}
      <FormControl disabled={!editable}>
        <StyledFormControlLabel
          control={
            <Checkbox
              checked={unlimitedStock}
              onChange={(_, checked) => {
                setValue("unlimitedStock", checked, { shouldDirty: true });
                if (savedUnlimited && stockEditable)
                  setValue("inventoryLevel", checked ? initialStock : "");
              }}
            />
          }
          label={tInventory("ingredients.unlimitedStock.label")}
        />
        <FormHelperText>
          {tInventory("ingredients.unlimitedStock.helperText")}
        </FormHelperText>
      </FormControl>
      {!unlimitedStock && (
        <>
          <StyledGrid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <NumberSpinner
                clearable
                disabled={!baseQuantity || !stockEditable}
                error={!!errors.inventoryLevel}
                format={{ maximumFractionDigits: 3 }}
                fullWidth
                helperText={
                  errors.inventoryLevel?.message ||
                  (savedUnlimited && (!inventoryLevel || !stockEditable)
                    ? tInventory("ingredients.unlimitedStock.recountHint")
                    : packageHint(
                        inventoryLevel,
                        stockDelta,
                        stockNote ? [stockNote] : [],
                      ))
                }
                label={
                  (savedUnlimited || unitChanged) && stockEditable
                    ? tInventory("ingredients.inventoryLevel.label")
                    : `${tInventory("ingredients.inventoryLevel.label")} ${tCommon("optional")}`
                }
                max={maxPackages(baseQuantity)}
                min={0}
                onValueChange={(value) =>
                  setValue(
                    "inventoryLevel",
                    value != null ? String(value) : "",
                    {
                      shouldValidate: isSubmitted,
                    },
                  )
                }
                placeholder={tInventory(
                  "ingredients.inventoryLevel.placeholder",
                )}
                step="any"
                value={inventoryLevel ? Number(inventoryLevel) : null}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <StyledTextField
                disabled={!editable}
                error={!!errors.inventoryLevelUnitText}
                fullWidth
                helperText={errors.inventoryLevelUnitText?.message}
                label={`${tInventory("ingredients.inventoryLevelUnitText.label")} ${tCommon("optional")}`}
                placeholder={tInventory(
                  "ingredients.inventoryLevelUnitText.placeholder",
                )}
                {...register("inventoryLevelUnitText")}
              />
            </Grid>
          </StyledGrid>
          {stockEditable && stockChanged && (
            <TextField
              error={!!errors.transactionNote}
              fullWidth
              helperText={errors.transactionNote?.message}
              label={`${tInventory("ingredients.transactionNote.label")} ${tCommon("optional")}`}
              placeholder={tInventory(
                "ingredients.transactionNote.placeholder",
              )}
              {...register("transactionNote", { shouldUnregister: true })}
            />
          )}
          <NumberSpinner
            clearable
            disabled={!baseQuantity || !editable}
            error={!!errors.lowStockThreshold}
            format={{ maximumFractionDigits: 3 }}
            fullWidth
            helperText={
              errors.lowStockThreshold?.message ||
              packageHint(lowStockThreshold, lowStockThresholdDelta)
            }
            label={`${tInventory("ingredients.lowStockThreshold.label")} ${tCommon("optional")}`}
            max={maxPackages(baseQuantity)}
            min={0}
            onValueChange={(value) =>
              setValue(
                "lowStockThreshold",
                value != null ? String(value) : "",
                {
                  shouldDirty: true,
                  shouldValidate: isSubmitted,
                },
              )
            }
            placeholder={tInventory(
              "ingredients.lowStockThreshold.placeholder",
            )}
            smallStep={1}
            step="any"
            value={lowStockThreshold ? Number(lowStockThreshold) : null}
          />
        </>
      )}
      {canViewPurchasing && (
        <>
          {!recipeId && (
            <Autocomplete
              {...supplierSearch}
              disabled={!editable}
              fullWidth
              getOptionLabel={({ name }) => name}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              onChange={(_, value) => {
                setSupplier(value);
                setValue("supplierId", value?.id ?? "", {
                  shouldDirty: true,
                  shouldValidate: isSubmitted,
                });
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  error={!!errors.supplierId}
                  helperText={errors.supplierId?.message}
                  label={`${tInventory("ingredients.supplierId.label")} ${tCommon("optional")}`}
                  placeholder={tInventory("ingredients.supplierId.placeholder")}
                  slotProps={{
                    ...params.slotProps,
                    input: {
                      ...params.slotProps.input,
                      endAdornment: (
                        <>
                          {supplierSearch.loading && (
                            <CircularProgress color="inherit" size={20} />
                          )}
                          {params.slotProps.input.endAdornment}
                        </>
                      ),
                    },
                  }}
                />
              )}
              value={supplier}
            />
          )}
          <TextField
            disabled={!editable}
            error={!!errors.url}
            fullWidth
            helperText={errors.url?.message}
            label={`${tInventory("ingredients.url.label")} ${tCommon("optional")}`}
            placeholder={tInventory("ingredients.url.placeholder")}
            {...register("url")}
          />
        </>
      )}
      <TextField
        disabled={!editable}
        error={!!errors.note}
        fullWidth
        helperText={errors.note?.message}
        label={`${tInventory("ingredients.note.label")} ${tCommon("optional")}`}
        placeholder={tInventory("ingredients.note.placeholder")}
        {...register("note")}
      />
    </FormBox>
  );
};

export default IngredientDialog;
