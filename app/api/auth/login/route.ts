import { NextRequest, NextResponse } from 'next/server'
import {
  checkRateLimit,
  recordAttempt,
  resetRateLimit,
  getClientIp,
} from '@/lib/rate-limit'

export async function POST(request: NextRequest) {
  try {
    // 获取客户端 IP
    const clientIp = getClientIp(request, request.headers)

    // 检查限流
    const rateLimitResult = checkRateLimit(clientIp)
    if (!rateLimitResult.allowed) {
      console.log(`[Login] 限流拦截 IP: ${clientIp}, 剩余 ${rateLimitResult.retryAfter} 秒`)
      const response = NextResponse.json(
        { error: '登录尝试次数过多，请稍后再试', retryAfter: rateLimitResult.retryAfter },
        { status: 429 }
      )
      response.headers.set('Retry-After', String(rateLimitResult.retryAfter))
      return response
    }

    const { password } = await request.json()

    if (!password) {
      return NextResponse.json(
        { error: '请输入密码' },
        { status: 400 }
      )
    }

    // 验证密码
    const adminPassword = process.env.ADMIN_PASSWORD
    if (!adminPassword) {
      console.error('ADMIN_PASSWORD 未配置')
      return NextResponse.json(
        { error: '服务器配置错误' },
        { status: 500 }
      )
    }

    if (password !== adminPassword) {
      // 记录失败尝试
      recordAttempt(clientIp)
      console.log(`[Login] 密码错误 IP: ${clientIp}`)
      return NextResponse.json(
        { error: '密码错误' },
        { status: 401 }
      )
    }

    // 登录成功，重置限流计数器
    resetRateLimit(clientIp)
    console.log(`[Login] 登录成功 IP: ${clientIp}`)

    // 创建session token（简单的时间戳+随机字符串）
    const sessionToken = `session_${Date.now()}_${Math.random().toString(36).substring(7)}`

    // 设置HTTP-only cookie
    const response = NextResponse.json(
      { success: true, message: '登录成功' },
      { status: 200 }
    )

    // 检查是否通过 HTTPS 访问
    const protocol = request.headers.get('x-forwarded-proto') ||
                     (request.url.startsWith('https') ? 'https' : 'http')

    const options = {
      secure: protocol === 'https',
      sameSite: 'lax' as const,
      maxAge: 24 * 60 * 60,
      path: '/',
    }
    response.cookies.set('admin_session', sessionToken, { ...options, httpOnly: true })
    // 仅提示浏览器需要检查登录状态，不含会话信息，不用于授权。
    response.cookies.set('admin_ui', '1', options)

    return response
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json(
      { error: '登录处理出错' },
      { status: 500 }
    )
  }
}
