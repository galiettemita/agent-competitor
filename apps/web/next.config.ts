import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // @repo/shared is shipped as TypeScript source — let Next transpile it.
  transpilePackages: ["@repo/shared"],
  // Prisma must stay external to the server bundle.
  serverExternalPackages: ["@prisma/client", "@prisma/engines"],
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
