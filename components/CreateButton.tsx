'use client'

import { useAdminSession } from './useAdminSession'
import Link from 'next/link'
import { Plus } from 'lucide-react'

export function CreateButton() {
  const isAuthenticated = useAdminSession()

  if (!isAuthenticated) {
    return null
  }

  return (
    <Link
      href="/admin/new"
      className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
      title="创建新文章"
    >
      <Plus className="w-4 h-4" />
      <span className="text-sm font-medium">创建</span>
    </Link>
  )
}
