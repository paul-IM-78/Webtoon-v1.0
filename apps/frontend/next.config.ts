import type { NextConfig } from "next";
import path from "node:path";

const imageRemotePatterns: NonNullable<NextConfig["images"]>["remotePatterns"] = [
  {
    protocol: "https",
    hostname: "picsum.photos",
  },
];

if (process.env.CLOUDFRONT_DOMAIN) {
  imageRemotePatterns.push({
    protocol: "https",
    hostname: process.env.CLOUDFRONT_DOMAIN,
  });
}

const nextConfig: NextConfig = {
  turbopack: {
    root: path.resolve(process.cwd(), "../.."),
  },
  images: {
    remotePatterns: imageRemotePatterns,
  },
};

export default nextConfig;
