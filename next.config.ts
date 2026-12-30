import type { NextConfig } from "next";
import { version } from "./package.json";

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_APP_VERSION: version },
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default nextConfig;
