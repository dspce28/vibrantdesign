import type { MetadataRoute } from "next";
import { company } from "@/data/site";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: company.name,
    short_name: company.shortName,
    description: company.descriptor,
    start_url: "/",
    display: "standalone",
    background_color: "#0d0c0b",
    theme_color: "#0d0c0b",
    icons: [{ src: "/icon.png", sizes: "512x512", type: "image/png" }],
  };
}
