export const storefrontHref = (locale: string, href: string) =>
  `${process.env.NEXT_PUBLIC_NEXT_URL}/${locale}${href}`;
