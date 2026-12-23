export const isWithinPrice = (
  salePrice: string | undefined,
  price: string | null | undefined,
) => !salePrice || !price || Number(salePrice) <= Number(price);
