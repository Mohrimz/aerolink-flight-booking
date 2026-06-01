/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  // Rewrites proxy '/api/*' requests server-side to the ALB so that an HTTPS
  // hosted frontend can call an HTTP backend without mixed-content errors.
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://<ALB_DNS_NAME>/api/:path*',
      },
    ];
  },
};

module.exports = nextConfig;
