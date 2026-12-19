import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Cho phép nhập file sao lưu lớn (có ảnh) từ app cũ
    serverActions: { bodySizeLimit: "25mb" },
  },
};

export default nextConfig;
