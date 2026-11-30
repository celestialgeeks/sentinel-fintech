import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // This app is an npm workspace, so dependencies are hoisted to the repository
  // root. Anchoring Turbopack there lets it resolve Next.js and installed modules
  // consistently in local and Vercel builds.
  turbopack: {
    root: path.resolve(__dirname, ".."),
  },
  // Dev-mode only. Next refuses to serve its own JS chunks to a host it does not
  // recognise, which silently leaves the page prerendered but not hydrated — a
  // login form then submits as a native GET instead of calling the API. Opening on
  // either host should work, so both are listed.
  allowedDevOrigins: ["localhost", "127.0.0.1"],
};

export default nextConfig;
