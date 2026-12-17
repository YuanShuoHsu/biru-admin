export const getHref = (
  pathname: string,
  params: Record<string, string | number | boolean | undefined | null> = {},
) => {
  const search = new URLSearchParams(
    Object.entries(params)
      .map(([key, value]) => [key, String(value ?? "")])
      .filter(([, value]) => value),
  ).toString();

  return search ? `${pathname}?${search}` : pathname;
};

const LOCAL_ORIGIN = "http://localhost";

// https://cheatsheetseries.owasp.org/cheatsheets/Unvalidated_Redirects_and_Forwards_Cheat_Sheet.html
export const toLocalPath = (value: unknown) => {
  if (typeof value !== "string" || !value.startsWith("/")) return undefined;

  const url = new URL(value, LOCAL_ORIGIN);
  if (url.origin !== LOCAL_ORIGIN) return undefined;

  return `${url.pathname}${url.search}${url.hash}`;
};
