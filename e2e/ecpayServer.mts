// 扮演綠界的電子發票 API：biru-api 用 node --import 載入這個檔案，它連綠界的請求就改由這裡回應
// https://developers.ecpay.com.tw/?p=7896
import { createCipheriv, createDecipheriv, randomInt } from "node:crypto";
import http, { type RequestOptions } from "node:http";
import https from "node:https";
import type { AddressInfo } from "node:net";
import { json } from "node:stream/consumers";

interface Issued {
  CustomerEmail: string;
  CustomerIdentifier?: string;
  InvoiceDate: string;
  InvoiceNo: string;
  Items: object[];
  RandomNumber: string;
  RelateNumber: string;
  SalesAmount: number;
  allowances: Allowance[];
  invalid: boolean;
}

interface Allowance {
  IA_Allow_No: string;
  IA_Date: string;
  IA_Invalid_Status: "0";
  IA_Invoice_No: string;
  IA_Total_Tax_Amount: number;
}

const INVOICE_HOST = "einvoice-stage.ecpay.com.tw";

const { ECPAY_INVOICE_HASH_IV = "", ECPAY_INVOICE_HASH_KEY = "" } = process.env;

const invoices: Issued[] = [];
const rejected = new Set<string>();

const decrypt = (data: string) => {
  const decipher = createDecipheriv(
    "aes-128-cbc",
    ECPAY_INVOICE_HASH_KEY,
    ECPAY_INVOICE_HASH_IV,
  );

  return JSON.parse(
    decodeURIComponent(
      decipher.update(data, "base64", "utf8") + decipher.final("utf8"),
    ),
  );
};

const encrypt = (data: object) => {
  const cipher = createCipheriv(
    "aes-128-cbc",
    ECPAY_INVOICE_HASH_KEY,
    ECPAY_INVOICE_HASH_IV,
  );

  return (
    cipher.update(encodeURIComponent(JSON.stringify(data)), "utf8", "base64") +
    cipher.final("base64")
  );
};

const taipeiNow = () =>
  new Date().toLocaleString("sv-SE", { timeZone: "Asia/Taipei" });

const REJECTION = { RtnCode: 0, RtnMsg: "E2E rejected" };

// 顧客 email 以 rejected-<動作>- 開頭時，那個動作第一次會被拒絕，再送就成功
const isRejected = (action: string, email: string) => {
  if (!email.startsWith(`rejected-${action}-`) || rejected.has(email))
    return false;
  rejected.add(email);

  return true;
};

const issue = (sent: Issued) => {
  if (isRejected("issue", sent.CustomerEmail)) return REJECTION;

  const invoice = {
    ...sent,
    InvoiceDate: taipeiNow(),
    InvoiceNo: `EE${String(randomInt(1e8)).padStart(8, "0")}`,
    RandomNumber: String(randomInt(1e4)).padStart(4, "0"),
    allowances: [],
    invalid: false,
  };
  invoices.push(invoice);

  return { ...invoice, RtnCode: 1, RtnMsg: "開立發票成功" };
};

const remainingOf = ({ SalesAmount, allowances }: Issued) =>
  allowances.reduce(
    (remaining, { IA_Total_Tax_Amount }) => remaining - IA_Total_Tax_Amount,
    SalesAmount,
  );

const allow = (invoice: Issued, amount: number) => {
  if (
    invoice.invalid ||
    amount > remainingOf(invoice) ||
    // 作廢被拒絕後會改開折讓，折讓也開不成才會留下失敗的發票
    invoice.CustomerEmail.startsWith("rejected-void-") ||
    isRejected("allowance", invoice.CustomerEmail)
  )
    return REJECTION;

  const allowance: Allowance = {
    IA_Allow_No: String(randomInt(1e12)).padStart(16, "0"),
    IA_Date: taipeiNow(),
    IA_Invalid_Status: "0",
    IA_Invoice_No: invoice.InvoiceNo,
    IA_Total_Tax_Amount: amount,
  };
  invoice.allowances.push(allowance);

  return {
    ...allowance,
    IA_Remain_Allowance_Amt: remainingOf(invoice),
    RtnCode: 1,
    RtnMsg: "成功",
  };
};

const describe = (invoice: Issued) => ({
  IIS_Create_Date: invoice.InvoiceDate,
  IIS_Identifier: invoice.CustomerIdentifier || "0000000000",
  IIS_Invalid_Status: invoice.invalid ? "1" : "0",
  IIS_Issue_Status: "1",
  IIS_Number: invoice.InvoiceNo,
  IIS_Random_Number: invoice.RandomNumber,
  IIS_Relate_Number: invoice.RelateNumber,
  IIS_Remain_Allowance_Amt: remainingOf(invoice),
  IIS_Sales_Amount: invoice.SalesAmount,
  IIS_Tax_Amount: 0,
  IIS_Upload_Status: "1",
  Items: invoice.Items,
  // 特店沒設定 QR Code 密碼種子時不會有條碼
  ...(!invoice.CustomerEmail.startsWith("unprintable-") && {
    PosBarCode: `11412${invoice.InvoiceNo}${invoice.RandomNumber}`,
    QRCode_Left: invoice.InvoiceNo.padEnd(77, "0"),
    QRCode_Right: "**",
  }),
});

const answer = (
  action: string,
  sent: Issued & { AllowanceAmount?: number; IsReprintInvoice?: "Y" },
) => {
  if (action === "Issue")
    return sent.CustomerEmail?.endsWith("@invoice.test") ? issue(sent) : null;

  const invoice = invoices.find(
    ({ InvoiceNo, RelateNumber }) =>
      InvoiceNo === sent.InvoiceNo || RelateNumber === sent.RelateNumber,
  );
  if (!invoice) return null;

  switch (action) {
    case "Allowance":
      if (invoice.CustomerEmail.startsWith("offline-allowance-")) return null;

      return allow(invoice, Number(sent.AllowanceAmount));
    case "GetAllowanceList":
      return {
        AllowanceInfo: invoice.allowances,
        RtnCode: 1,
        RtnMsg: "查詢成功",
      };
    case "GetIssue":
      return { ...describe(invoice), RtnCode: 1, RtnMsg: "查詢成功" };
    case "Invalid":
      if (
        invoice.invalid ||
        invoice.allowances.length ||
        isRejected("void", invoice.CustomerEmail)
      )
        return REJECTION;
      invoice.invalid = true;

      return { InvoiceNo: invoice.InvoiceNo, RtnCode: 1, RtnMsg: "作廢成功" };
    case "InvoicePrint":
      return {
        InvoiceHtml: `https://${INVOICE_HOST}/print/${invoice.InvoiceNo}/${sent.IsReprintInvoice ? "reprint" : "original"}`,
        RtnCode: 1,
        RtnMsg: "成功",
      };
    default:
      return null;
  }
};

const server = http.createServer(async (request, response) => {
  const [, folder, action, copy] = request.url!.split("/");
  if (folder === "print") {
    response
      .setHeader("Content-Type", "text/html")
      .end(`<html><head></head><body>${action} ${copy}</body></html>`);

    return;
  }

  const result =
    folder === "B2CInvoice" && request.method === "POST"
      ? answer(
          action,
          decrypt(((await json(request)) as { Data: string }).Data),
        )
      : null;
  // 其他測試的發票當作連不到綠界
  if (!result) {
    request.socket.destroy();

    return;
  }

  response.setHeader("Content-Type", "application/json").end(
    JSON.stringify({
      Data: encrypt(result),
      TransCode: 1,
      TransMsg: "Success",
    }),
  );
});

server.listen(0, "127.0.0.1");
server.unref();

const { request } = https;

https.request = ((options: RequestOptions, ...rest: []) =>
  options.hostname === INVOICE_HOST
    ? http.request(
        {
          ...options,
          agent: undefined,
          host: undefined,
          hostname: "127.0.0.1",
          port: (server.address() as AddressInfo).port,
          protocol: "http:",
        },
        ...rest,
      )
    : request(options, ...rest)) as typeof https.request;

// 作廢重開更正統一編號時，biru-api 會向經濟部商工登記查公司名稱與地址
// https://data.gcis.nat.gov.tw/resources/swagger/index.html
const { fetch } = globalThis;

globalThis.fetch = (input, init) => {
  const url = decodeURIComponent(String(input));
  if (!url.startsWith("https://data.gcis.nat.gov.tw/"))
    return fetch(input, init);

  return Promise.resolve(
    Response.json(
      url.includes("Business_Accounting_NO eq 22099131")
        ? [
            {
              Company_Location: "1 Registered Road",
              Company_Name: "E2E Company",
              Company_Status_Desc: "核准設立",
              Responsible_Name: "",
            },
          ]
        : [],
    ),
  );
};
