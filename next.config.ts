import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return ["/auth/forgot-password", "/auth/reset-password", "/api/auth/password-recovery/:path*"].map(source => ({
      source,
      headers: [
        { key: "Cache-Control", value: "no-store" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Content-Type-Options", value: "nosniff" },
      ],
    }));
  },
};

export default nextConfig;
