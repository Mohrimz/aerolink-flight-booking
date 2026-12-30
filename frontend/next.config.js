/** @type {import('next').NextConfig} */

// Upstream API gateway that '/api/*' is proxied to. Locally this is the Nginx
// gateway from docker-compose; in AWS it is the Application Load Balancer.
const API_GATEWAY_URL = process.env.API_GATEWAY_URL || 'http://localhost:8080';

const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  // Proxy '/api/*' server-side so an HTTPS-hosted frontend can reach an HTTP
  // backend without browser mixed-content errors.
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${API_GATEWAY_URL}/api/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
