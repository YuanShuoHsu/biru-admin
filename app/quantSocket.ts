"use client";

import { Manager } from "socket.io-client";

export const quantSocket = new Manager(process.env.NEXT_PUBLIC_QUANT_URL, {
  withCredentials: true,
}).socket("/quant");
