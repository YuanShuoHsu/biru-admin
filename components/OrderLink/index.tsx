import { DEFAULT_PAGINATION_QUERY } from "@/constants/pagination";

import { Link } from "@mui/material";

import { getHref } from "@/utils/href";

interface OrderLinkProps {
  confirmationNumber?: string | null;
  orderNumber?: string | null;
  organizationSlug?: string;
}

const OrderLink = ({
  confirmationNumber,
  orderNumber,
  organizationSlug,
}: OrderLinkProps) => (
  <Link
    href={getHref("/orders/list", {
      ...DEFAULT_PAGINATION_QUERY,
      filterField: confirmationNumber ? "confirmationNumber" : "orderNumber",
      filterOperator: "equals",
      filterValue: confirmationNumber ?? orderNumber,
      organization: organizationSlug,
    })}
    underline="hover"
  >
    {confirmationNumber ?? orderNumber}
  </Link>
);

export default OrderLink;
