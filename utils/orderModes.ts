import { orderModeValues } from "@/types/api";
import type { ApiOrderMode } from "@/types/orderMode";

export const getStoreOrderModes = (driveThruEnabled: boolean): ApiOrderMode[] =>
  orderModeValues.filter((mode) => driveThruEnabled || mode !== "driveThru");
