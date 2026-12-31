import HomeClient from '@/components/HomeClient'
import { extractCategories, extractSources, extractTags, getAllPosts, toPostSummary } from '@/lib/posts'
import { getSourceBySubdomainMerged } from '@/lib/source-store'

export default async function Home({ subdomain = null }: { subdomain?: string | null }) {
  const source = getSourceBySubdomainMerged(subdomain)
  const allPosts = await getAllPosts()
  const posts = source ? allPosts.filter((post) => post.source === source) : allPosts

  return (
    <HomeClient
      initialPosts={posts.map(toPostSummary)}
      allTags={extractTags(posts)}
      allCategories={extractCategories(posts)}
      allSources={extractSources(posts)}
      currentSubdomain={subdomain}
    />
  )
}
