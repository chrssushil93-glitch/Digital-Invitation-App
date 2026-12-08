/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Room for a logo upload from the admin settings (the file itself is capped at 1 MB).
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
  // Template artwork (app/art) is cached for good by browsers; each deploy gets new addresses for it.
  env: { NEXT_PUBLIC_ART_V: (process.env.VERCEL_GIT_COMMIT_SHA || Date.now().toString(36)).slice(0, 8) },
};
export default nextConfig;
