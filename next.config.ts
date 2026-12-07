import type { NextConfig } from "next";

/**
 * Two build targets:
 *  - default (`npm run build`): Vercel preview / any Node host.
 *  - `STATIC_EXPORT=1 npm run build` → `out/` folder of plain HTML/CSS/JS
 *    that uploads straight to Hostinger's public_html (no Node needed).
 *
 * Cache Components / Partial Prefetching are off because Next does not yet
 * support them with `output: "export"`, and we want one codebase for both.
 */
const isStatic = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  ...(isStatic ? { output: "export" as const } : {}),
  // Matches the current WordPress URLs (/project/zomato-ahmedabad/) so no ranking is lost.
  trailingSlash: true,
  images: {
    // Photos are pre-optimised to WebP at build-asset time (see scripts/),
    // so the loader just picks the right pre-rendered width. Works on static hosting.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    deviceSizes: [640, 768, 1080, 1600, 1920],
    imageSizes: [320, 480],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
