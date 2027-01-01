import { defineAppSetup } from 'valaxy'

function encodeRoutePath(path: string) {
  return path
    .split('/')
    .map((segment) => {
      if (!segment) return segment
      try {
        return encodeURIComponent(decodeURIComponent(segment))
      } catch {
        return encodeURIComponent(segment)
      }
    })
    .join('/')
}

export default defineAppSetup(({ router }) => {
  // SSG 路由按百分号编码注册；搜索等入口会推入未编码中文路径，需要先对齐。
  router.beforeEach((to) => {
    const encoded = encodeRoutePath(to.path)
    if (encoded === to.path) return true
    return {
      path: encoded,
      query: to.query,
      hash: to.hash,
      replace: true,
    }
  })
})
