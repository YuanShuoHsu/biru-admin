"use client";

import { type BaseSyntheticEvent, useEffect, useState } from "react";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useForm, useWatch } from "react-hook-form";
import useSWR, { useSWRConfig } from "swr";

import {
  isQuantAccountKey,
  quantAccountUrl,
} from "../../../useQuantCredentials";
import CredentialSelect, { NoCredential } from "../CredentialSelect";
import OrderConfirm from "../OrderConfirm";
import {
  type OrderForm,
  floorToPrecision,
  useOrderFormSchema,
} from "./definitions";

import ErrorAlert from "@/components/ErrorAlert";
import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  Button,
  ButtonGroup,
  InputAdornment,
  Stack,
  Tab,
  Tabs,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  PlaceQuantOrderDto,
  PlaceQuantOrderResponse,
  QuantBalance,
  QuantCredential,
  QuantMarket,
  QuantOrderSide,
  QuantOrderType,
} from "@/types/quant";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const PERCENTAGES = [0.25, 0.5, 0.75, 1];

interface TradePanelProps {
  credential?: QuantCredential;
  credentials: QuantCredential[];
  lastPrice: number;
  market: QuantMarket;
  onCredentialChange: (id: string) => void;
  pickedPrice: { price: number } | null;
}

const TradePanel = ({
  credential,
  credentials,
  lastPrice,
  market,
  onCredentialChange,
  pickedPrice,
}: TradePanelProps) => {
  const tQuant = useTranslations("quant");
  const format = useFormatter();
  const { mutate } = useSWRConfig();
  const setDialog = useDialogStore((state) => state.setDialog);

  const [side, setSide] = useState<QuantOrderSide>("BUY");
  const [type, setType] = useState<QuantOrderType>("LIMIT");

  const {
    data: balances,
    error: balancesError,
    mutate: mutateBalances,
  } = useSWR<QuantBalance[]>(
    credential ? quantAccountUrl(credential.id, "balances") : null,
    fetcher,
  );
  const available = (coin: string) =>
    balances?.find((balance) => balance.coin === coin)?.free ?? 0;
  const baseAvailable = available(market.baseCurrency);
  const quoteAvailable = available(market.quoteCurrency);

  const schema = useOrderFormSchema({
    baseAvailable,
    market,
    quoteAvailable,
    side,
    type,
  });

  const {
    control,
    formState: { errors, isSubmitted, isSubmitting },
    handleSubmit,
    register,
    reset,
    setValue,
  } = useForm<OrderForm>({
    defaultValues: { amount: "", price: "", size: "" },
    resolver: zodResolver(schema),
  });

  const [amount, price, size] = useWatch({
    control,
    name: ["amount", "price", "size"],
  });

  useEffect(() => {
    if (pickedPrice)
      setValue("price", pickedPrice.price.toFixed(market.pricePrecision));
  }, [market.pricePrecision, pickedPrice, setValue]);

  if (!credential) return <NoCredential />;
  if (!balances && balancesError)
    return (
      <Stack sx={{ gap: 2 }}>
        <CredentialSelect
          credential={credential}
          credentials={credentials}
          onChange={onCredentialChange}
        />
        <ErrorAlert onRetry={() => mutateBalances()} />
      </Stack>
    );

  const setOptions = { shouldValidate: isSubmitted };

  const fillPercentage = (ratio: number) => {
    if (side === "SELL")
      return setValue(
        "size",
        floorToPrecision(baseAvailable * ratio, market.sizePrecision),
        setOptions,
      );
    if (type === "MARKET")
      return setValue(
        "amount",
        floorToPrecision(quoteAvailable * ratio, market.amountPrecision),
        setOptions,
      );

    const limitPrice = Number(price) || lastPrice;
    setValue(
      "size",
      floorToPrecision(
        (quoteAvailable * ratio) / limitPrice,
        market.sizePrecision,
      ),
      setOptions,
    );
  };

  const placeOrder = async ({ amount, price, size }: OrderForm) => {
    try {
      await fetcher<PlaceQuantOrderResponse>(
        quantAccountUrl(credential.id, "orders"),
        {
          body: JSON.stringify({
            side,
            symbol: market.symbol,
            type,
            ...(type === "LIMIT"
              ? { price, size }
              : side === "BUY"
                ? { amount }
                : { size }),
          } satisfies PlaceQuantOrderDto),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        },
      );

      enqueueSnackbar(tQuant("order.success"), { variant: "success" });
      reset({ amount: "", price, size: "" });
      void mutate(isQuantAccountKey(credential.id));
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }
  };

  const confirmOrder = ({ amount, price, size }: OrderForm) => {
    const { baseCurrency, quoteCurrency } = market;
    const isMarketBuy = type === "MARKET" && side === "BUY";

    setDialog({
      content: (
        <OrderConfirm
          rows={[
            {
              label: tQuant("order.confirm.pair"),
              value: `${baseCurrency}/${quoteCurrency}`,
            },
            {
              label: tQuant("order.confirm.side"),
              value: tQuant(`order.side.${side}`),
            },
            {
              label: tQuant("order.confirm.type"),
              value: tQuant(`order.type.${type}`),
            },
            {
              label: tQuant("order.price"),
              value:
                type === "LIMIT"
                  ? `${price} ${quoteCurrency}`
                  : tQuant("order.type.MARKET"),
            },
            isMarketBuy
              ? {
                  label: tQuant("order.amount"),
                  value: `${amount} ${quoteCurrency}`,
                }
              : {
                  label: tQuant("order.size"),
                  value: `${size} ${baseCurrency}`,
                },
          ]}
        />
      ),
      onConfirm: () => placeOrder({ amount, price, size }),
      open: true,
      title: tQuant("order.confirm.title"),
    });
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(confirmOrder)(event);

  const isMarketBuy = type === "MARKET" && side === "BUY";
  const availableCoin =
    side === "BUY" ? market.quoteCurrency : market.baseCurrency;
  const total = Number(price) * Number(size);

  return (
    <FormBox onSubmit={onSubmit}>
      <CredentialSelect
        credential={credential}
        credentials={credentials}
        onChange={onCredentialChange}
      />
      <ToggleButtonGroup
        exclusive
        fullWidth
        onChange={(_, value: QuantOrderSide | null) => {
          if (!value) return;
          setSide(value);
          reset({ amount: "", price, size: "" });
        }}
        size="small"
        value={side}
      >
        <ToggleButton color="success" value="BUY">
          {tQuant("order.side.BUY")}
        </ToggleButton>
        <ToggleButton color="error" value="SELL">
          {tQuant("order.side.SELL")}
        </ToggleButton>
      </ToggleButtonGroup>
      <Tabs
        onChange={(_, value: QuantOrderType) => {
          setType(value);
          reset({ amount: "", price, size: "" });
        }}
        value={type}
        variant="fullWidth"
      >
        <Tab label={tQuant("order.type.LIMIT")} value="LIMIT" />
        <Tab label={tQuant("order.type.MARKET")} value="MARKET" />
      </Tabs>
      <Typography color="text.secondary" variant="body2">
        {tQuant("order.available")}{" "}
        {format.number(side === "BUY" ? quoteAvailable : baseAvailable, {
          maximumFractionDigits:
            side === "BUY" ? market.pricePrecision : market.sizePrecision,
        })}{" "}
        {availableCoin}
      </Typography>
      {type === "LIMIT" && (
        <TextField
          {...register("price")}
          error={!!errors.price}
          helperText={errors.price?.message}
          label={tQuant("order.price")}
          required
          slotProps={{
            htmlInput: { inputMode: "decimal" },
            input: {
              endAdornment: (
                <InputAdornment position="end">
                  {market.quoteCurrency}
                </InputAdornment>
              ),
            },
          }}
          value={price}
        />
      )}
      {isMarketBuy ? (
        <TextField
          {...register("amount")}
          error={!!errors.amount}
          helperText={errors.amount?.message}
          label={tQuant("order.amount")}
          required
          slotProps={{
            htmlInput: { inputMode: "decimal" },
            input: {
              endAdornment: (
                <InputAdornment position="end">
                  {market.quoteCurrency}
                </InputAdornment>
              ),
            },
          }}
          value={amount}
        />
      ) : (
        <TextField
          {...register("size")}
          error={!!errors.size}
          helperText={errors.size?.message}
          label={tQuant("order.size")}
          required
          slotProps={{
            htmlInput: { inputMode: "decimal" },
            input: {
              endAdornment: (
                <InputAdornment position="end">
                  {market.baseCurrency}
                </InputAdornment>
              ),
            },
          }}
          value={size}
        />
      )}
      <ButtonGroup fullWidth size="small" variant="outlined">
        {PERCENTAGES.map((ratio) => (
          <Button key={ratio} onClick={() => fillPercentage(ratio)}>
            {format.number(ratio, { style: "percent" })}
          </Button>
        ))}
      </ButtonGroup>
      {type === "LIMIT" && (
        <Typography color="text.secondary" variant="body2">
          {tQuant("order.total")}{" "}
          {Number.isFinite(total) && total > 0
            ? format.number(total, {
                maximumFractionDigits: market.pricePrecision,
              })
            : "—"}{" "}
          {market.quoteCurrency}
        </Typography>
      )}
      <Button
        color={side === "BUY" ? "success" : "error"}
        loading={isSubmitting}
        type="submit"
        variant="contained"
      >
        {tQuant("order.submit", {
          coin: market.baseCurrency,
          side: tQuant(`order.side.${side}`),
        })}
      </Button>
    </FormBox>
  );
};

export default TradePanel;
