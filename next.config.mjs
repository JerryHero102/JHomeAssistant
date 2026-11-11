/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  allowedDevOrigins: [
    'homeserver.thieulamtaysonmiennam.id.vn',
    '*.thieulamtaysonmiennam.id.vn',
    '*.trycloudflare.com',
    'localhost:3000',
    '127.0.0.1:3000',
    '192.168.1.26:3000',
  ],
  async rewrites() {
    return [
      {
        source: '/api/devices/:path*',
        destination: 'http://127.0.0.1:8000/api/devices/:path*',
      },
      {
        source: '/api/devices',
        destination: 'http://127.0.0.1:8000/api/devices',
      },
      {
        source: '/api/control/:path*',
        destination: 'http://127.0.0.1:8000/api/control/:path*',
      },
      {
        source: '/api/control',
        destination: 'http://127.0.0.1:8000/api/control',
      },
      {
        source: '/api/esp/:path*',
        destination: 'http://127.0.0.1:8000/api/esp/:path*',
      },
      {
        source: '/api/esp',
        destination: 'http://127.0.0.1:8000/api/esp',
      },
      {
        source: '/api/system/:path*',
        destination: 'http://127.0.0.1:8000/api/system/:path*',
      },
      {
        source: '/api/schedules/:path*',
        destination: 'http://127.0.0.1:8000/api/schedules/:path*',
      },
      {
        source: '/api/schedules',
        destination: 'http://127.0.0.1:8000/api/schedules',
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
