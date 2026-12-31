import { createSvgIcon } from "@mui/material";

const strokeProps = {
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  strokeWidth: 1.8,
} as const;

const phone = <rect height="19" rx="2.5" width="12" x="6" y="2.5" />;

export const AddToPhone = createSvgIcon(
  <g {...strokeProps}>
    {phone}
    <path d="M12 8.5v7M8.5 12h7" />
  </g>,
  "AddToPhone",
);

export const SwipeFromEdge = createSvgIcon(
  <g {...strokeProps}>
    {phone}
    <path d="M2.5 12h12M11.5 8.8l3.2 3.2-3.2 3.2" />
  </g>,
  "SwipeFromEdge",
);
