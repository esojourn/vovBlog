import { notFound } from 'next/navigation'
import Home from '@/components/Home'
import { isStaticPublicDeployment } from '@/lib/publisher-mode'
import { getSourceSubdomains } from '@/lib/source-store'

export const dynamicParams = false

export function generateStaticParams() {
  if (!isStaticPublicDeployment()) return []

  return getSourceSubdomains().map((subdomain) => ({ subdomain }))
}

export default async function SourceHomePage({ params }: { params: Promise<{ subdomain: string }> }) {
  if (!isStaticPublicDeployment()) notFound()

  const { subdomain } = await params
  return <Home subdomain={subdomain} />
}
