import { headers } from "next/headers";

// https://vercel.com/docs/headers/request-headers#x-forwarded-for
export const forwardClientIpHeaders = (
  requestHeaders: Headers,
): Record<string, string> => {
  const ip = requestHeaders.get("x-forwarded-for")?.split(",")[0].trim();
  const secret = process.env.CLIENT_IP_FORWARD_SECRET?.trim();

  return ip && secret
    ? { "x-forwarded-client-ip": ip, "x-client-ip-forward-secret": secret }
    : {};
};

export const clientIpHeaders = async () =>
  forwardClientIpHeaders(await headers());
