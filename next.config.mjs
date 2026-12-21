/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // Room for a logo upload from the admin settings (the file itself is capped at 1 MB).
    serverActions: { bodySizeLimit: "2mb" },
    // An invitation link's picture reads its fonts from lib/og, and a scene design's picture from public/scenes,
    // at run time. It also needs sharp's native engine and libvips (its @img packages for Linux): sharp's module
    // entry loads those in a way the build's file tracer does not follow, so they are named here, or the
    // deployed picture route would be missing them.
    outputFileTracingIncludes: {
      "/i/[slug]/poster": [
        "./lib/og/*.woff",
        "./public/scenes/*/thumb.webp",
        "./node_modules/@img/sharp-linux*/**/*",
        "./node_modules/@img/sharp-libvips-linux*/**/*",
      ],
    },
  },
  // Template artwork (app/art) is cached for good by browsers; each deploy gets new addresses for it.
  env: { NEXT_PUBLIC_ART_V: (process.env.VERCEL_GIT_COMMIT_SHA || Date.now().toString(36)).slice(0, 8) },
  // A Midnight Club preview is shown in a frame by the host's dashboard on this site, and by no other site.
  async headers() {
    return [
      {
        source: "/preview/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
    ];
  },
};
export default nextConfig;
