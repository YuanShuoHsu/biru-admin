import { fetcher } from "./fetcher";

import type {
  EmailCampaignAudience,
  EmailCampaignListResponse,
} from "@/types/emailCampaigns";

export const EMAIL_CAMPAIGNS_PATH = "/api/email-campaigns";
export const EMAIL_CAMPAIGN_AUDIENCE_PATH = `${EMAIL_CAMPAIGNS_PATH}/audience`;

export const getEmailCampaigns = (init?: RequestInit) =>
  fetcher<EmailCampaignListResponse>(EMAIL_CAMPAIGNS_PATH, init);

export const getEmailCampaignAudience = (init?: RequestInit) =>
  fetcher<EmailCampaignAudience>(EMAIL_CAMPAIGN_AUDIENCE_PATH, init);
