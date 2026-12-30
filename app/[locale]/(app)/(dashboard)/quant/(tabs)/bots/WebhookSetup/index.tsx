"use client";

import { useTranslations } from "next-intl";

import { Alert, Stack, Typography } from "@mui/material";

import CopyField from "@/components/CopyField";

const API_URL = process.env.NEXT_PUBLIC_QUANT_URL;

const webhookUrl = (botId: string) => `${API_URL}/api/quant/webhooks/${botId}`;

// TradingView 的 {{timenow}} 每次觸發都不同，當作訊號 id 讓重送只執行一次
const alertTemplate = (token: string) =>
  JSON.stringify({ action: "buy", id: "{{timenow}}", token });

interface WebhookSetupProps {
  botId: string;
  /** 只有剛建立或剛重新產生時才拿得到 token */
  token?: string;
}

const WebhookSetup = ({ botId, token }: WebhookSetupProps) => {
  const tWebhook = useTranslations("quant.bots.webhook");

  return (
    <Stack sx={{ gap: 2 }}>
      <CopyField label={tWebhook("url")} value={webhookUrl(botId)} />
      {token && (
        <>
          <Alert severity="warning">{tWebhook("tokenOnce")}</Alert>
          <CopyField
            label={tWebhook("template")}
            value={alertTemplate(token)}
          />
          <Typography color="text.secondary" variant="caption">
            {tWebhook("actionsHint")}
          </Typography>
        </>
      )}
    </Stack>
  );
};

export default WebhookSetup;
