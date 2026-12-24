import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@booksbury/shared'],
  distDir: process.env.NODE_ENV === 'development' ? '.next-dev' : '.next',
};

export default nextConfig;
