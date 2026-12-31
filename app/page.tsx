import { headers, cookies } from 'next/headers'
import Home from '@/components/Home'
import { getCurrentSubdomain, getMainDomain } from '@/lib/domain-utils'
import { isPublisherMode, isStaticPublicDeployment } from '@/lib/publisher-mode'

export default async function HomePage() {
  // 公开版在构建时生成，来源子域由静态路由规则重写。
  if (isStaticPublicDeployment()) return <Home />

  if (isPublisherMode()) {
    const cookieStore = await cookies()
    if (!cookieStore.get('admin_session')?.value) return null
  }

  const headersList = await headers()
  const host = headersList.get('x-forwarded-host') || headersList.get('host')
  const subdomain = getCurrentSubdomain(getMainDomain(), host)

  return <Home subdomain={subdomain} />
}
