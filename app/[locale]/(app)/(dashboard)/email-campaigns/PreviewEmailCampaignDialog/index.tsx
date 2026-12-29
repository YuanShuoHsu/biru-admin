"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type SyntheticEvent, useState } from "react";

import FormBox from "@/components/FormBox";

import { useSession } from "@/hooks/useSession";

import { type Locale, routing } from "@/i18n/routing";

import { apiClient } from "@/lib/api-client";

import {
  Alert,
  Button,
  Card,
  CardContent,
  Stack,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { EmailCampaign } from "@/types/emailCampaigns";

import { getErrorMessage } from "@/utils/errors";

const MailStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  overflowWrap: "anywhere",
}));

// https://mui.com/material-ui/guides/typescript/#complications-with-the-component-prop
const StyledButton = styled(Button)({
  alignSelf: "center",
}) as typeof Button;

export const PREVIEW_EMAIL_CAMPAIGN_FORM_ID = "preview-email-campaign-form";

interface PreviewEmailCampaignDialogProps {
  campaign: EmailCampaign;
}

const PreviewEmailCampaignDialog = ({
  campaign: { actionLabel, actionPath, body, id, subject },
}: PreviewEmailCampaignDialogProps) => {
  const [lang, setLang] = useState<Locale>(routing.defaultLocale);

  const { confirmLoading, setDialog } = useDialogStore((state) => state);

  const email = useSession()?.user.email ?? "";

  const tCommon = useTranslations("common");
  const tEmailCampaigns = useTranslations("emailCampaigns");

  const contentLang = subject[lang] ? lang : routing.defaultLocale;

  const handleSendTest = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (confirmLoading) return;

    try {
      setDialog({ confirmLoading: true });

      await apiClient.POST("/api/email-campaigns/{emailCampaignId}/test", {
        body: { lang },
        params: { path: { emailCampaignId: id } },
      });

      enqueueSnackbar(tEmailCampaigns("actions.test.success", { email }), {
        variant: "success",
      });
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      setDialog({ confirmLoading: false });
    }
  };

  return (
    <FormBox id={PREVIEW_EMAIL_CAMPAIGN_FORM_ID} onSubmit={handleSendTest}>
      <Tabs
        aria-label={tCommon("language")}
        onChange={(_event, value: Locale) => setLang(value)}
        scrollButtons="auto"
        value={lang}
        variant="scrollable"
      >
        {routing.locales.map((value) => (
          <Tab key={value} label={tCommon(`locales.${value}`)} value={value} />
        ))}
      </Tabs>
      {contentLang !== lang && (
        <Alert severity="info">{tEmailCampaigns("preview.fallback")}</Alert>
      )}
      <Card variant="outlined">
        <CardContent>
          <MailStack lang={contentLang}>
            <Typography component="h2" variant="h6">
              {subject[contentLang]}
            </Typography>
            {(body[contentLang] ?? "")
              .split("\n")
              .filter((line) => line.trim())
              .map((line, index) => (
                <Typography key={index} variant="body2">
                  {line}
                </Typography>
              ))}
            {actionLabel && actionPath && (
              <StyledButton
                href={`${process.env.NEXT_PUBLIC_NEXT_URL}/${lang}${actionPath}`}
                rel="noopener noreferrer"
                target="_blank"
                variant="contained"
              >
                {actionLabel[contentLang]}
              </StyledButton>
            )}
          </MailStack>
        </CardContent>
      </Card>
      <Typography color="textSecondary" variant="body2">
        {tEmailCampaigns("preview.testHint", { email })}
      </Typography>
    </FormBox>
  );
};

export default PreviewEmailCampaignDialog;
