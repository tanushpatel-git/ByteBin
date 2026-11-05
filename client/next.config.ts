import type { NextConfig } from "next";

function imageKitHostname(): string {
  const endpoint = process.env.IMAGEKIT_URL_ENDPOINT;
  if (!endpoint) return "ik.imagekit.io";

  try {
    return new URL(endpoint).hostname;
  } catch {
    return "ik.imagekit.io";
  }
}

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: imageKitHostname() }],
  },
  reactCompiler: true,
};

export default nextConfig;
