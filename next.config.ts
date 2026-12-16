import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Pictures are sent through server actions: a reward photo (up to 2 MB) and
  // a form's logo or background (up to 5 MB).
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  partialPrefetching: true,
  // The student card PDF reads its fonts and logo from the repository at run time.
  outputFileTracingIncludes: { "/api/badges/students": ["./src/lib/badges/assets/**"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
