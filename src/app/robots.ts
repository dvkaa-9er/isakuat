import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// SITE_URL is only set at runtime (fly.toml [env]), not during the Docker
// build - prerendering this statically would bake in the dev fallback
// ("http://localhost:3000") instead of the real domain. See sitemap.ts for
// the same reasoning in more detail.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/account", "/login", "/register", "/forgot-password", "/reset-password"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
