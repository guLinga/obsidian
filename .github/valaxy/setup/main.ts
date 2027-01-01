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

function collapseRepeatedList(list: string[]) {
  let items = list.filter(Boolean)
  while (items.length >= 2 && items.length % 2 === 0) {
    const mid = items.length / 2
    const head = items.slice(0, mid)
    const tail = items.slice(mid)
    if (!head.every((item, index) => item === tail[index])) break
    items = head
  }
  return items
}

function uniqueList(list: string[]) {
  return [...new Set(list.filter(Boolean))]
}

function normalizeRouteTaxonomy(router: { getRoutes: () => Array<{ meta?: { frontmatter?: { categories?: string | string[], tags?: string[] } } }> }) {
  for (const route of router.getRoutes()) {
    const frontmatter = route.meta?.frontmatter
    if (!frontmatter) continue
    if (Array.isArray(frontmatter.categories))
      frontmatter.categories = collapseRepeatedList(frontmatter.categories)
    if (Array.isArray(frontmatter.tags))
      frontmatter.tags = uniqueList(frontmatter.tags)
  }
}

export default defineAppSetup(({ router }) => {
  normalizeRouteTaxonomy(router)
  router.afterEach(() => {
    normalizeRouteTaxonomy(router)
  })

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
