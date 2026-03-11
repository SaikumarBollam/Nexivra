import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Nexivra — Professional & Business Ecosystem",
    short_name: "Nexivra",
    description:
      "AI-powered professional networking, recruitment, mentorship, events, startups, and B2B collaboration.",
    start_url: "/",
    display: "standalone",
    background_color: "#F4F2EE",
    theme_color: "#4F46E5",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
