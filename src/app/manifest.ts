import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "My Mentor",
    short_name: "My Mentor",
    description: "A calm, privacy-first recovery companion built for one healthy step at a time.",
    start_url: "/",
    display: "standalone",
    background_color: "#F6F3ED",
    theme_color: "#F6F3ED",
    orientation: "portrait",
    icons: [
      {
        src: "/assets/icons/pwa-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any"
      },
      {
        src: "/assets/icons/pwa-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any"
      }
    ]
  };
}
