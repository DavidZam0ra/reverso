import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Reverso",
    short_name: "Reverso",
    description: "Tu cuaderno de entrenamiento: plan, realidad y coach.",
    lang: "es",
    start_url: "/calendario",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0D0F12",
    theme_color: "#0D0F12",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
