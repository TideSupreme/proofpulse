/** @type {import('next').NextConfig} */
const path = require('path')

const nextConfig = {
  outputFileTracingRoot: __dirname,
  webpack: (config) => {
    config.module.strictExportPresence = false
    config.resolve.alias = {
      ...config.resolve.alias,
      '@tidecloak/react': path.resolve(__dirname, 'node_modules/@tidecloak/react/dist/esm/index.js'),
    }
    return config
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [{ key: 'Content-Security-Policy', value: "frame-src 'self' *" }],
      },
      {
        source: '/tide_dpop/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: "script-src 'unsafe-inline'; frame-src 'self' *" },
          { key: 'Allow-CSP-From', value: '*' },
        ],
      },
    ]
  },
  async rewrites() {
    return [{ source: '/tide_dpop/:path*', destination: '/tide_dpop_auth.html' }]
  },
}

module.exports = nextConfig
