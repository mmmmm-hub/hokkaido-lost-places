import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

// GitHub Pages 用の静的書き出し(.github/workflows/pages.yml)。basePath は /<リポジトリ名>
const isStatic = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  ...(isStatic ? { output: "export" as const, trailingSlash: true } : {}),
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || "",
  // 親フォルダにある別の package-lock.json を、このプロジェクトの基準と誤認しないように
  turbopack: { root: path.dirname(fileURLToPath(import.meta.url)) },
};

export default nextConfig;
