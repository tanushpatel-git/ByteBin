import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = publicEnv.apiUrl || "http://localhost:3000";
  const lastModified = new Date();

  return [
    { url: `${origin}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${origin}/login`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${origin}/register`, lastModified, changeFrequency: "monthly", priority: 0.8 },
  ];
}
