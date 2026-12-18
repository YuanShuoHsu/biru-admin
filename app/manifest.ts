// https://nextjs.org/docs/app/guides/progressive-web-apps#creating-the-web-app-manifest

import { blueGrey } from "@mui/material/colors";
import type { MetadataRoute } from "next";

const APP_NAME = "Biru Coffee Admin";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_NAME,
    description: APP_NAME,
    start_url: "/",
    scope: "/",
    display: "standalone",
    // 與 theme.ts 的 light 配色一致：background.default 與 primary.main
    background_color: blueGrey[50],
    theme_color: blueGrey[500],
    icons: [
      {
        src: "/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icon-maskable-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon-maskable-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
