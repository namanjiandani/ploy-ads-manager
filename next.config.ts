import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Logo uploads on the setup screen go through a Server Action (max 3 MB
  // file, decisions.md E4). The default limit is 1 MB.
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
  },
  // The finished PNG is drawn with these files (src/lib/ads/render.tsx), so they ship with the server code too.
  outputFileTracingIncludes: { "/**": ["./public/ad-fonts/*.ttf"] },
  // Ad pictures are 1080x1920 PNGs of 2-3 MB: the grids ask for a small WebP (decisions.md, R11).
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/ad-images/**" }],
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
