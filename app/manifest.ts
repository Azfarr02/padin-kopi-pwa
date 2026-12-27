import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Pa'din Kopi Ais Nilai",
    short_name: "Pa'din Kopi",
    description: "Order your coffee for self-pickup in Nilai.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f8f3e9",
    theme_color: "#493426",
    lang: "en-MY",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
