/**
 * 发布模式工具函数
 */

/**
 * 判断是否启用发布模式
 */
export function isPublisherMode(): boolean {
  return process.env.PUBLISHER_MODE === 'true'
}

// 公开部署的文章随 Git 重新构建。本地发布端继续读取实时文件。
export function isStaticPublicDeployment(): boolean {
  return process.env.VERCEL === '1' && !isPublisherMode()
}
