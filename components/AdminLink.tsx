'use client'

import { useAdminSession } from './useAdminSession'
import Link from 'next/link'
import { Settings } from 'lucide-react'

export function AdminLink() {
  const isAuthenticated = useAdminSession()

  if (!isAuthenticated) {
    return null
  }

  return (
    <Link
      href="/admin"
      className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
      title="进入后台管理"
    >
      <Settings className="w-4 h-4" />
      <span className="text-sm font-medium">管理</span>
    </Link>
  )
}
