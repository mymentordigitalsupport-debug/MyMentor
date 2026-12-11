import type { MetadataRoute } from "next";
import { PUBLIC_SITE_URL } from "@/lib/public-site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: [
        "/",
        "/about",
        "/articles",
        "/books",
        "/contact",
        "/courses",
        "/editorial-policy",
        "/faq",
        "/privacy",
        "/terms",
        "/threads",
      ],
      disallow: [
        "/admin/",
        "/api/",
        "/author/",
        "/auth/",
        "/course/",
        "/journey/",
        "/journal/",
        "/payments/",
        "/onboarding/",
        "/progress/",
        "/resources/",
        "/settings/",
        "/today/",
        "/login",
        "/register",
        "/admin-login",
        "/authors-login",
        "/authors-register",
      ],
    },
    sitemap: `${PUBLIC_SITE_URL}/sitemap.xml`,
    host: PUBLIC_SITE_URL,
  };
}
