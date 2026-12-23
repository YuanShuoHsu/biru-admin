import { type APIRequestContext, expect } from "@playwright/test";
import { createHash } from "node:crypto";

const API_URL = process.env.NEXT_PUBLIC_NEST_URL ?? "http://localhost:3001";

// https://developers.ecpay.com.tw/?p=2902
const checkMacValue = (fields: Record<string, string>) => {
  const { ECPAY_BASE_HASH_IV, ECPAY_BASE_HASH_KEY } = process.env;
  if (!ECPAY_BASE_HASH_KEY || !ECPAY_BASE_HASH_IV)
    throw new Error(
      "ECPAY_BASE_HASH_KEY and ECPAY_BASE_HASH_IV must match biru-api",
    );

  const sorted = Object.keys(fields)
    .sort((a, b) => (a.toLowerCase() < b.toLowerCase() ? -1 : 1))
    .map((key) => `${key}=${fields[key]}`)
    .join("&");
  const encoded = encodeURIComponent(
    `HashKey=${ECPAY_BASE_HASH_KEY}&${sorted}&HashIV=${ECPAY_BASE_HASH_IV}`,
  )
    .replace(/[!'()*~]/g, (char) => `%${char.charCodeAt(0).toString(16)}`)
    .toLowerCase()
    .replace(/%20/g, "+")
    .replace(/%2d/g, "-")
    .replace(/%5f/g, "_")
    .replace(/%2e/g, ".")
    .replace(/%21/g, "!")
    .replace(/%2a/g, "*")
    .replace(/%28/g, "(")
    .replace(/%29/g, ")");

  return createHash("sha256").update(encoded).digest("hex").toUpperCase();
};

// 測試不連綠界，由測試扮演綠界送付款結果
// https://developers.ecpay.com.tw/?p=2878
export const notifyPayment = async (
  guest: APIRequestContext,
  { accessToken, id }: { accessToken: string; id: string },
  { amount, forged = false }: { amount: string; forged?: boolean },
) => {
  const checkout = await guest.post(`${API_URL}/api/ecpay`, {
    data: { Language: "ENG", TradeDesc: "E2E", accessToken, orderId: id },
  });
  expect(checkout.ok(), await checkout.text()).toBe(true);
  const { fields: sent } = (await checkout.json()) as {
    fields: Record<string, string>;
  };
  const fields: Record<string, string> = {
    CustomField1: sent.CustomField1,
    CustomField2: "",
    CustomField3: "",
    CustomField4: "",
    MerchantID: sent.MerchantID,
    MerchantTradeNo: sent.MerchantTradeNo,
    PaymentDate: sent.MerchantTradeDate,
    PaymentType: "DigitalPayment_Jkopay",
    PaymentTypeChargeFee: "3",
    RtnCode: "1",
    RtnMsg: "交易成功",
    SimulatePaid: "0",
    StoreID: "",
    TradeAmt: amount,
    TradeDate: sent.MerchantTradeDate,
    TradeNo: `E2E${Date.now()}`,
  };
  const response = await guest.post(`${API_URL}/api/ecpay/return`, {
    form: {
      ...fields,
      CheckMacValue: forged ? "0".repeat(64) : checkMacValue(fields),
    },
  });

  return response.text();
};
