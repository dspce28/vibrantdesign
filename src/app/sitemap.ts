import type { MetadataRoute } from "next";
import { SITE_URL } from "@/data/site";
import { projects } from "@/data/projects";
import { services } from "@/data/services";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const page = (path: string, priority: number, changeFrequency: "weekly" | "monthly" = "monthly") => ({ url: `${SITE_URL}${path}`, lastModified: now, changeFrequency, priority });
  return [
    page("/", 1, "weekly"),
    page("/projects/", 0.9, "weekly"),
    page("/services/", 0.9),
    ...services.map((s) => page(`/${s.slug}/`, 0.9)),
    page("/process/", 0.7),
    page("/plan-your-office/", 0.8),
    page("/virtual-tours/", 0.8),
    page("/team/", 0.6),
    page("/about/", 0.7),
    page("/recognition/", 0.5),
    page("/blogs/", 0.6, "weekly"),
    page("/career/", 0.4),
    page("/contact-us/", 0.8),
    ...projects.map((p) => ({
      ...page(`/project/${p.slug}/`, 0.6),
      images: p.images.map((i) => `${SITE_URL}${i.src}-1600.webp`),
    })),
  ];
}
