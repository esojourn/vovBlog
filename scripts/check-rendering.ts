// 在构建目录中执行 bun scripts/check-rendering.ts public 或 publisher。
// 使用随机本机端口和临时密码，不写文章，也不访问部署站点。
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { chromium, type BrowserContext, type Page } from 'playwright'
import { getMainDomain } from '../lib/domain-utils'
import { getAllPosts } from '../lib/posts'
import { hasMetaMatch } from '../lib/search'
import { getMergedSources } from '../lib/source-store'

const mode = process.argv[2]
assert(mode === 'public' || mode === 'publisher', '请选择 public 或 publisher 构建')
const isPublic = mode === 'public'
const { routes } = JSON.parse(readFileSync('.next/prerender-manifest.json', 'utf8'))
for (const path of ['/', '/feed.xml']) {
  assert.equal(path in routes, isPublic, `${path} 的预渲染状态与 ${mode} 不符，请重新构建`)
}
const posts = await getAllPosts()
const published = posts.filter((post) => post.published)
assert(published.length > 0, '需要至少一篇已发布的文章')
const article = `/blog/${published[0].slug}`
const index = '/search-index.json'
const password = randomUUID()

async function checkHosts({ request }: BrowserContext) {
  const domain = getMainDomain()
  const hosts = new Map([[domain, posts], [`www.${domain}`, posts]])
  for (const { id, subdomain } of getMergedSources()) {
    if (!subdomain || subdomain === 'www') continue
    assert(`/source-view/${subdomain}` in routes, `未预生成 ${subdomain}`)
    hosts.set(`${subdomain}.${domain}`, posts.filter((post) => post.source === id))
  }
  for (const [host, expected] of hosts) {
    const html = await request.get('/', { headers: { host } })
    const rsc = await request.get('/', { headers: { host, RSC: '1' } })
    for (const response of [html, rsc]) {
      assert.equal(response.status(), 200, host)
      assert.equal(response.headers()['x-nextjs-cache'], 'HIT', host)
    }
    // 同一时间发布的文章在 Bun 和 Node 的目录遍历顺序可能不同。
    const summaries = [...(await rsc.text()).matchAll(/"slug":"([^"]+)"/g)].map((m) => m[1])
    assert.deepEqual([...summaries].sort(), expected.map((p) => p.slug).sort(), host)
    const cards = [...(await html.text()).matchAll(/href="\/blog\/([^"]+)"><article/g)]
    const visible = new Set(expected.filter((p) => p.published).map((p) => p.slug))
    assert.deepEqual(cards.map((m) => m[1]), summaries.filter((slug) => visible.has(slug)).slice(0, 20), host)
  }
  console.log(`通过 ${hosts.size} 个域名的 HTML 和站内导航检查`)
}

async function checkAnonymous(page: Page) {
  const requests: string[] = []
  page.on('request', (req) => requests.push(new URL(req.url()).pathname))
  await page.goto('/', { waitUntil: 'networkidle' })
  assert(!requests.some((path) => path.startsWith('/blog/') || path === index), '首页提前加载了文章或索引')
  const search = page.getByPlaceholder('搜索文章...')
  const term = published.map((post) => post.content.trim().slice(0, 30).trim())
    .find((text) => text && !text.includes('\n') && !hasMetaMatch(posts, text))
  assert(term, '需要一个仅在正文中出现的测试词')
  const [response] = await Promise.all([
    page.waitForResponse('**/search-index.json'),
    search.fill(term),
  ])
  assert.equal(response.status(), 200)
  const hit = published.find((post) => post.content.toLowerCase().includes(term.toLowerCase()))!
  await page.locator(`main a[href="/blog/${hit.slug}"]`).click()
  await page.getByText('返回文章列表').click()
  await search.waitFor()
  assert.equal(requests.filter((path) => path === index).length, 1)
  assert(!requests.includes('/api/auth/check'), '匿名浏览发起了登录检查')
}

async function checkRestricted({ request }: BrowserContext) {
  for (const path of [article, index]) {
    const response = await request.get(path, { maxRedirects: 0 })
    assert.equal(response.status(), 307, path)
    assert(response.headers().location.endsWith('/unauthorized'))
  }
  assert(!(await (await request.get('/')).text()).includes('initialPosts'))
}

async function checkAdmin(context: BrowserContext, page: Page) {
  const { request } = context
  assert.equal((await request.get('/admin', { maxRedirects: 0 })).status(), 307)
  for (const path of ['posts', 'upload', 'proxy-upload', 'fetch-wechat-article']) {
    assert.equal((await request.post(`/api/${path}`)).status(), 401, path)
  }
  await page.goto('/')
  const login = await page.evaluate(async (password) => {
    const response = await globalThis.fetch('/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }),
    })
    return response.status
  }, password)
  assert.equal(login, 200)
  await page.reload()
  await page.locator('a[href="/admin"]').waitFor()
  await page.locator('a[href="/admin/new"]').waitFor()
  await page.goto(article)
  await page.locator('a[href^="/admin/edit/"]').waitFor()
  const response = await request.get(index)
  assert.equal(response.status(), 200)
  if (!isPublic) assert.match(response.headers()['cache-control'], /no-store/)
  const logout = await page.evaluate(async () => (await globalThis.fetch('/api/auth/logout', { method: 'POST' })).status)
  assert.equal(logout, 200)
  assert(!(await context.cookies()).some(({ name }) => ['admin_session', 'admin_ui'].includes(name)))
  if (!isPublic) await checkRestricted(context)
}

const server = spawn('node', ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '0'], {
  env: { ...process.env, ADMIN_PASSWORD: password, VERCEL: isPublic ? '1' : '', PUBLISHER_MODE: String(!isPublic) },
  stdio: ['ignore', 'pipe', 'inherit'],
})
try {
  let baseURL: string | undefined
  for await (const line of createInterface({ input: server.stdout })) {
    baseURL ??= line.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
    if (line.includes('Ready in')) break
  }
  assert(baseURL, '测试服务器未能启动')
  const browser = await chromium.launch()
  try {
    const context = await browser.newContext({ baseURL })
    await context.route('**/*', (route) => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort())
    const page = await context.newPage()
    if (isPublic) {
      await checkHosts(context)
      await checkAnonymous(page)
    } else {
      await checkRestricted(context)
    }
    await checkAdmin(context, page)
    console.log(`${mode} 浏览和登录检查通过`)
  } finally {
    await browser.close()
  }
} finally {
  server.kill()
}
