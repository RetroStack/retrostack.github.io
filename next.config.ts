import { execFileSync } from "node:child_process";
import type { NextConfig } from "next";

/**
 * Which build this is, for bug reports: the commit CI is building, else the
 * commit checked out here (a local deploy has no GITHUB_SHA), else "dev".
 */
function buildId(): string {
  const fromCi = process.env.GITHUB_SHA?.trim();
  if (fromCi) return fromCi.slice(0, 7);
  try {
    const head = execFileSync("git", ["rev-parse", "--short=7", "HEAD"], { stdio: ["ignore", "pipe", "ignore"] });
    return head.toString().trim() || "dev";
  } catch {
    return "dev";
  }
}

const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  trailingSlash: true,
  env: { NEXT_PUBLIC_BUILD_ID: buildId() },
};

export default nextConfig;
