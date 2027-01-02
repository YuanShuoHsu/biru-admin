import { type APIRequestContext } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { API_URL } from "./catalogItems";
import { json } from "./staff";

// 自己的分潤方案、合作對象和合作碼
export const createPartnerCode = async (platformAdmin: APIRequestContext) => {
  const post = async (path: string, data: object) =>
    json<{ id: string }>(
      await platformAdmin.post(`${API_URL}/api/${path}`, { data }),
    );
  const code = `E2E${randomUUID().slice(0, 8).toUpperCase()}`;
  const { id: commissionPlanId } = await post("partner-commission-plans", {
    commissionType: "percentage",
    commissionValue: 10,
    name: code,
  });
  const { id } = await post("partners", { commissionPlanId, name: code });
  await post(`partners/${id}/codes`, {
    code,
    discountType: "fixed",
    discountValue: 20,
  });

  return code;
};
