/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Room for a logo upload from the admin settings (the file itself is capped at 1 MB).
  // The Midnight Club's link poster reads its two fonts from lib/og at run time.
  experimental: { serverActions: { bodySizeLimit: "2mb" }, outputFileTracingIncludes: { "/i/[slug]/poster": ["./lib/og/*.woff"] } },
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
