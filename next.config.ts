import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@neondatabase/serverless"],
  // /tools/* was a duplicate of the (site) tool routes and rendered without
  // site chrome. Keep old links working.
  async redirects() {
    return [
      { source: "/tools/ai-writer", destination: "/ai-content-writer", permanent: true },
      { source: "/tools/paraphraser", destination: "/ai-rephraser", permanent: true },
      { source: "/tools/plagiarism-checker", destination: "/plagiarism-checker", permanent: true },
    ];
  },
};

export default nextConfig;
