// https://nextjs.org/docs/app/guides/progressive-web-apps#creating-the-web-app-manifest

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
    background_color: "#eceff1",
    theme_color: "#607d8b",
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
    ],
  };
}
