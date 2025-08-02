import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
    ],
  },
  experimental: {
    // This is to allow the Next.js dev server to accept requests from the
    // Firebase Studio environment.
    //allowedDevOrigins: [
    //  '6000-firebase-studio-1754077451791.cluster-etsqrqvqyvd4erxx7qq32imrjk.cloudworkstations.dev',
   // ],
  },
};

export default nextConfig;
