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

// https://developer.mozilla.org/en-US/docs/Web/API/URL/URL
export const toLocalPath = (value: unknown) => {
  if (typeof value !== "string" || !value.startsWith("/")) return undefined;

  try {
    const url = new URL(value, LOCAL_ORIGIN);
    if (url.origin !== LOCAL_ORIGIN) return undefined;

    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return undefined;
  }
};

export const isPathWithin = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(`${path}/`);
