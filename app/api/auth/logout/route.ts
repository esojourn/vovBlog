import { NextRequest, NextResponse } from 'next/server'

export async function POST(_request: NextRequest) {
  const response = NextResponse.json(
    { success: true, message: '已登出' },
    { status: 200 }
  )

  // 清除session cookie
  response.cookies.delete('admin_session')
  response.cookies.delete('admin_ui')

  return response
}
