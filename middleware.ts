import { NextRequest, NextResponse } from 'next/server'

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname
  if (pathname === '/admin/login' || request.cookies.get('admin_session')?.value) {
    return NextResponse.next()
  }

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: '未授权，请先登录' }, { status: 401 })
  }

  return NextResponse.redirect(new URL('/admin/login', request.url))
}

// 只在后台和写入、导入接口执行。发布模式的阅读限制见 next.config.ts。
export const config = {
  matcher: [
    '/admin/:path*',
    '/api/posts/:path*',
    '/api/upload/:path*',
    '/api/fetch-wechat-article',
    '/api/proxy-upload',
  ],
}
