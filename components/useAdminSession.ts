'use client'

import { useEffect, useState } from 'react'

let pendingCheck: Promise<boolean> | undefined

function checkAdminSession() {
  pendingCheck ??= fetch('/api/auth/check')
    .then((response) => response.ok)
    .catch(() => false)
    .finally(() => { pendingCheck = undefined })

  return pendingCheck
}

export function useAdminSession() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  useEffect(() => {
    // 仅用非敏感提示跳过匿名请求，认证仍由服务端读取 HttpOnly 会话。
    if (!document.cookie.split(';').some((item) => item.trim() === 'admin_ui=1')) return

    let mounted = true
    void checkAdminSession().then((authenticated) => {
      if (mounted) setIsAuthenticated(authenticated)
    })
    return () => { mounted = false }
  }, [])

  return isAuthenticated
}
