import type { NextConfig } from 'next'
import { extractMainDomain } from './lib/domain-utils'
import { isPublisherMode, isStaticPublicDeployment } from './lib/publisher-mode'
import { getSourceSubdomains } from './lib/source-store'

const nextConfig: NextConfig = {
  async redirects() {
    if (!isPublisherMode()) return []

    return ['/blog/:path+', '/search-index.json'].map((source) => ({
      source,
      missing: [{ type: 'cookie', key: 'admin_session', value: '.+' }],
      destination: '/unauthorized',
      permanent: false,
    }))
  },
  async rewrites() {
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
    if (!isStaticPublicDeployment() || !siteUrl) return []

    const domain = extractMainDomain(siteUrl).replaceAll('.', '\\.')
    const beforeFiles = getSourceSubdomains().map((subdomain) => ({
      source: '/',
      has: [{ type: 'host' as const, value: `${subdomain}\\.${domain}` }],
      destination: `/source-view/${subdomain}`,
    }))

    return { beforeFiles, afterFiles: [], fallback: [] }
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
    ],
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 768, 1024, 1280, 1920],
    imageSizes: [256, 320, 384, 512],
    minimumCacheTTL: 60 * 60 * 24 * 30, // 30 days cache
  },
  turbopack: {
    root: __dirname,
  },
  outputFileTracingIncludes: {
    '/': ['./content/**/*'],
    '/api/**': ['./content/**/*'],
    '/blog/**': ['./content/**/*'],
  },
}

export default nextConfig
