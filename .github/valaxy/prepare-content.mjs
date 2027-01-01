import { execFileSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const scriptDir = path.dirname(fileURLToPath(import.meta.url))

function readArg(name, fallback) {
  const idx = process.argv.indexOf(name)
  if (idx >= 0 && process.argv[idx + 1]) return path.resolve(process.argv[idx + 1])
  return fallback
}

const valaxyRoot = readArg("--valaxy", scriptDir)
const vaultRoot = readArg("--vault", path.resolve(scriptDir, "../.."))

const IGNORE_PREFIXES = [
  ".git",
  ".github",
  ".obsidian",
  ".claudian",
  ".copilot",
  "article-annotator",
  "node_modules",
  "private",
  "templates",
  "忽略不计",
  "临时文件",
]

const IGNORE_FILES = new Set(["作业/临时文件.md", ".DS_Store"])

function toPosix(p) {
  return p.split(path.sep).join("/")
}

function isIgnored(relPath) {
  const posix = toPosix(relPath)
  if (IGNORE_FILES.has(posix)) return true
  return IGNORE_PREFIXES.some((prefix) => posix === prefix || posix.startsWith(`${prefix}/`))
}

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name)
    const rel = path.relative(vaultRoot, abs)
    if (isIgnored(rel)) continue
    if (entry.isDirectory()) walk(abs, acc)
    else acc.push(rel)
  }
  return acc
}

function parseFrontmatter(text) {
  if (!text.startsWith("---")) return { data: {}, body: text, raw: "" }
  const end = text.indexOf("\n---", 3)
  if (end < 0) return { data: {}, body: text, raw: "" }
  const raw = text.slice(3, end).replace(/^\n/, "")
  const body = text.slice(end + 4).replace(/^\n/, "")
  const data = {}
  for (const line of raw.split("\n")) {
    const match = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/)
    if (!match) continue
    data[match[1]] = match[2].replace(/^["']|["']$/g, "")
  }
  return { data, body, raw }
}

function unquoteYaml(value) {
  return String(value).trim().replace(/^["']|["']$/g, "")
}

function parseYamlList(raw, key) {
  const lines = String(raw || "").split("\n")
  const items = []
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(new RegExp(`^${key}:\\s*(.*)$`))
    if (!match) continue
    const rest = match[1].trim()
    if (rest.startsWith("[") && rest.endsWith("]")) {
      for (const part of rest.slice(1, -1).split(",")) {
        const item = unquoteYaml(part)
        if (item) items.push(item)
      }
    } else if (rest) {
      items.push(unquoteYaml(rest))
    } else {
      for (let j = i + 1; j < lines.length; j++) {
        const itemMatch = lines[j].match(/^\s+-\s+(.*)$/)
        if (!itemMatch) break
        const item = unquoteYaml(itemMatch[1])
        if (item) items.push(item)
      }
    }
    break
  }
  return items
}

function uniqueList(list) {
  const seen = new Set()
  const out = []
  for (const item of list) {
    if (!item || seen.has(item)) continue
    seen.add(item)
    out.push(item)
  }
  return out
}

function isTruthyFlag(value) {
  return /^(true|yes|1)$/i.test(String(value || "").trim())
}

function collectTags(parsed) {
  const tags = [
    ...parseYamlList(parsed.raw, "tags"),
    ...parseYamlList(parsed.raw, "categories"),
  ]
  if (isTruthyFlag(parsed.data.read)) tags.push("已读")
  return uniqueList(tags)
}

function yamlEscape(value) {
  const text = String(value)
  if (text === "") return '""'
  if (
    /[:#{}[\],&*?|<>=!%@`]/.test(text)
    || /^\s|\s$/.test(text)
    || /^(?:~|null|true|false|yes|no|on|off)$/i.test(text)
    || /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(text)
    || /^0x[\da-f]+$/i.test(text)
  )
    return JSON.stringify(text)
  return text
}

function folderCategories(srcRel) {
  const parts = toPosix(srcRel).split("/").filter(Boolean)
  if (parts.length < 2) return []
  return parts.slice(0, -1)
}

function appendCategories(lines, categories) {
  const list = Array.isArray(categories)
    ? categories.filter(Boolean)
    : categories
      ? [categories]
      : []
  if (list.length === 0) return
  if (list.length === 1) {
    lines.push(`categories: ${yamlEscape(list[0])}`)
    return
  }
  lines.push("categories:")
  for (const item of list) lines.push(`  - ${yamlEscape(item)}`)
}

function appendTags(lines, tags) {
  if (!tags.length) return
  lines.push("tags:")
  for (const tag of tags) lines.push(`  - ${yamlEscape(tag)}`)
}

function normalizeDate(value) {
  const text = String(value || "").trim().replace(/^["']|["']$/g, "")
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return ""
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const utc = new Date(Date.UTC(year, month - 1, day))
  if (
    utc.getUTCFullYear() !== year
    || utc.getUTCMonth() !== month - 1
    || utc.getUTCDate() !== day
  )
    return ""
  return `${match[1]}-${match[2]}-${match[3]}`
}

function gitDate(relPath) {
  try {
    const out = execFileSync("git", ["log", "--follow", "--format=%cs", "--reverse", "--", relPath], {
      cwd: vaultRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim().split("\n")[0]
    if (out) return out
  } catch {
    // ignore
  }
  try {
    return fs.statSync(path.join(vaultRoot, relPath)).mtime.toISOString().slice(0, 10)
  } catch {
    return "2026-01-01"
  }
}

function encodeHref(relPath) {
  return `/${relPath.split("/").map(encodeURIComponent).join("/")}`
}

function stripExt(name) {
  return name.replace(/\.(?:md|png|jpe?g|gif|webp|svg|pdf)$/i, "")
}

// Valaxy SSG 会把路径中的 `.` 当成扩展名；`&` 会截断 URL，目录/文件名里这些字符需要先替换掉
function safeRel(relPath) {
  return relPath
    .split("/")
    .map((segment) => segment.replaceAll(".", "-").replaceAll("&", "-"))
    .join("/")
}

function buildIndex(files) {
  const notes = []
  const assets = []
  for (const rel of files) {
    const posix = toPosix(rel)
    if (posix.endsWith(".md")) notes.push(posix)
    else assets.push(posix)
  }

  const byBase = new Map()
  const byPath = new Map()
  for (const note of notes) {
    const noExt = stripExt(note)
    const base = path.posix.basename(noExt)
    byPath.set(noExt, note)
    byPath.set(note, note)
    if (!byBase.has(base)) byBase.set(base, [])
    byBase.get(base).push(note)
  }

  const assetsByBase = new Map()
  for (const asset of assets) {
    const base = path.posix.basename(asset)
    if (!assetsByBase.has(base)) assetsByBase.set(base, [])
    assetsByBase.get(base).push(asset)
  }

  return { notes, assets, byBase, byPath, assetsByBase }
}

function resolveNote(target, currentRel, index) {
  const cleaned = decodeURIComponent(target.trim()).replace(/\\/g, "/").replace(/^\.\//, "")
  const noExt = stripExt(cleaned)
  const candidates = []

  if (cleaned.includes("/")) {
    const fromRoot = noExt
    const fromCurrent = toPosix(path.posix.normalize(path.posix.join(path.posix.dirname(currentRel), noExt)))
    candidates.push(fromRoot, fromCurrent)
  } else {
    candidates.push(noExt)
    const sameDir = toPosix(path.posix.join(path.posix.dirname(currentRel), noExt))
    candidates.push(sameDir)
  }

  for (const key of candidates) {
    if (index.byPath.has(key)) return index.byPath.get(key)
  }

  const base = path.posix.basename(noExt)
  const hits = index.byBase.get(base) || []
  if (hits.length === 1) return hits[0]
  return null
}

function resolveAsset(target, index) {
  const cleaned = decodeURIComponent(target.trim()).replace(/\\/g, "/").replace(/^\.\//, "")
  if (index.assets.includes(cleaned)) return cleaned
  const base = path.posix.basename(cleaned)
  const hits = index.assetsByBase.get(base) || []
  if (hits.length === 1) return hits[0]
  const inAttachments = `attachments/${base}`
  if (index.assets.includes(inAttachments)) return inAttachments
  return cleaned
}

function existingAsset(target, currentRel, index) {
  let cleaned = target.trim().replace(/^<|>$/g, "")
  try {
    cleaned = decodeURIComponent(cleaned)
  } catch {
    // keep original when the path is not URI-encoded
  }
  cleaned = cleaned.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\//, "")
  if (!cleaned || cleaned.endsWith("/")) return null

  const candidates = [cleaned]
  if (cleaned.startsWith("images/"))
    candidates.push(`attachments/old-site/${cleaned.slice("images/".length)}`)
  if (currentRel)
    candidates.push(path.posix.normalize(path.posix.join(path.posix.dirname(currentRel), cleaned)))

  for (const candidate of candidates) {
    if (index.assets.includes(candidate)) return candidate
  }

  // 带目录的路径只按原路径匹配，避免 5.png 这类通用文件名误绑到别的文章配图。
  if (cleaned.includes("/")) return null
  const resolved = resolveAsset(cleaned, index)
  return index.assets.includes(resolved) ? resolved : null
}

function noteHref(noteRel) {
  if (noteRel === "index.md") return encodeHref("posts/忽略不计")
  return encodeHref(`posts/${safeRel(stripExt(noteRel))}`)
}

function convertOutsideCode(text, convert) {
  const parts = text.split(/(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`]*`)/g)
  return parts
    .map((part, i) => (i % 2 === 1 ? part : convert(part)))
    .join("")
}

const HTML_TAGS = new Set([
  "a", "abbr", "address", "area", "article", "aside", "audio", "b", "base", "bdi", "bdo",
  "blockquote", "body", "br", "button", "canvas", "caption", "cite", "code", "col", "colgroup",
  "data", "datalist", "dd", "del", "details", "dfn", "dialog", "div", "dl", "dt", "em", "embed",
  "fieldset", "figcaption", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6",
  "head", "header", "hgroup", "hr", "html", "i", "iframe", "img", "input", "ins", "kbd", "label",
  "legend", "li", "link", "main", "map", "mark", "menu", "meta", "meter", "nav", "noscript",
  "object", "ol", "optgroup", "option", "output", "p", "picture", "pre", "progress", "q", "rp",
  "rt", "ruby", "s", "samp", "script", "section", "select", "slot", "small", "source", "span",
  "strong", "style", "sub", "summary", "sup", "table", "tbody", "td", "template", "textarea",
  "tfoot", "th", "thead", "time", "title", "tr", "track", "u", "ul", "var", "video", "wbr",
  "font", "svg", "path", "g", "rect", "text", "tspan", "use", "polyline", "circle", "line",
  "ellipse", "defs",
])

function escapeHtml(text) {
  return text.replaceAll("<", "&lt;").replaceAll(">", "&gt;")
}

function looksLikeTsGeneric(inner) {
  const trimmed = inner.trim()
  if (!trimmed || trimmed.startsWith("/")) return false
  if (HTML_TAGS.has(trimmed.toLowerCase())) return false
  return /^[A-Za-z_][\w\s,.[\]|&]*$/.test(trimmed)
}

// Hexo 旧文里常见未闭合锚点、font 包裹 Markdown，Vue 模板会直接编译失败。
function normalizeHtmlForVue(chunk) {
  let out = chunk.replace(/<p(\s[^>]*)?>([^<\n]*)<p>/gi, "<p$1>$2</p>")
  out = out.replace(/<font\b([^>]*)>([\s\S]*?)<\/font>/gi, (_, attrs, inner) => {
    const color = /\bcolor\s*=\s*(["']?)([^"'>\s]+)\1/i.exec(attrs)
    const style = color ? ` style="color:${color[2]}"` : ""
    if (inner.includes("\n"))
      return `<div${style}>\n\n${inner.trim()}\n\n</div>`
    return `<span${style}>${inner}</span>`
  })
  return out
}

// Valaxy 会把 Markdown 编译成 Vue 模板。正文里未闭合的 <string>、<Type> 会被当成标签。
function escapeVueUnsafeTags(chunk) {
  let out = chunk.replace(/\b([A-Za-z_][\w.]*)<([^>\n]+)>/g, (full, _name, inner) => {
    if (!looksLikeTsGeneric(inner)) return full
    return escapeHtml(full)
  })
  out = out.replace(/<([A-Za-z][\w:-]*)(\s[^>\n]*)?>/g, (full, name) => {
    if (full.endsWith("/>")) return full
    if (HTML_TAGS.has(name.toLowerCase())) return full
    const close = new RegExp(`</${name}\\s*>`, "i")
    if (close.test(chunk)) return full
    return escapeHtml(full)
  })
  return out
}

function convertMarkdown(text, currentRel, index) {
  return convertOutsideCode(text, (chunk) => {
    let out = chunk.replace(/!\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|([^\]]+))?\]\]/g, (_, target, alias) => {
      const asset = resolveAsset(target, index)
      const href = encodeHref(asset)
      const size = alias && /^\d+$/.test(alias.trim()) ? alias.trim() : ""
      if (size) return `<img src="${href}" alt="${path.posix.basename(asset)}" width="${size}" />`
      const alt = alias || path.posix.basename(stripExt(asset))
      return `![${alt}](${href})`
    })

    // Markdown 图片会被编译成模块导入；旧站 /images 路径和缺失文件会让 SSG 构建失败。
    out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (full, alt, href) => {
      const raw = href.trim()
      const target = raw.replace(/\s+(?:"[^"]*"|'[^']*')\s*$/, "")
      if (/^(https?:|data:|mailto:)/i.test(target)) return full
      const asset = existingAsset(target, currentRel, index)
      if (!asset) return alt
      return `![${alt}](${encodeHref(asset)})`
    })

    out = out.replace(/#?\[\[([^\]|#]+)(?:#([^\]|]+))?(?:\|([^\]]+))?\]\]/g, (full, target, heading, alias) => {
      const note = resolveNote(target, currentRel, index)
      const label = alias || target
      if (!note) return alias || target
      let href = noteHref(note)
      if (heading) href += `#${encodeURIComponent(heading.trim())}`
      return `[${label}](${href})`
    })

    // 附件链接改成站点可访问路径；并非真实地址的链接还原成正文，避免被当成站内死链
    out = out.replace(/(!?)\[([^\]]*)\]\(([^)]+)\)/g, (full, bang, text, href) => {
      if (bang) return full
      const target = href.trim()
      if (/^(https?:|mailto:|tel:|#|\/)/i.test(target)) return full
      if (/^(?:\.\.?\/)/.test(target)) return full
      const asset = existingAsset(target, currentRel, index)
      if (asset) return `[${text}](${encodeHref(asset)})`
      if (/\.(?:md|html?|png|jpe?g|gif|webp|svg|pdf)(?:[?#].*)?$/i.test(target)) return full
      return `${text}（${target}）`
    })

    return escapeVueUnsafeTags(normalizeHtmlForVue(out))
  })
}

function writeNote(srcRel, destRel, index, extra = {}) {
  const src = path.join(vaultRoot, srcRel)
  const dest = path.join(valaxyRoot, destRel)
  fs.mkdirSync(path.dirname(dest), { recursive: true })

  const original = fs.readFileSync(src, "utf8")
  const parsed = parseFrontmatter(original)
  const title = extra.title || parsed.data.title || path.posix.basename(stripExt(srcRel))
  const date = normalizeDate(parsed.data.date) || gitDate(srcRel)
  const category = extra.categories || folderCategories(srcRel)
  const converted = convertMarkdown(parsed.body, srcRel, index)

  const lines = ["---", `title: ${yamlEscape(title)}`, `date: ${date}`]
  if (extra.layout) lines.push(`layout: ${extra.layout}`)
  appendCategories(lines, category)
  appendTags(lines, collectTags(parsed))
  lines.push("---", "", converted)
  fs.writeFileSync(dest, lines.join("\n"), "utf8")
}

function copyAttachments(index) {
  const destRoot = path.join(valaxyRoot, "public")
  for (const asset of index.assets) {
    if (!asset.startsWith("attachments/")) continue
    const src = path.join(vaultRoot, asset)
    const dest = path.join(destRoot, asset)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    fs.copyFileSync(src, dest)
  }

  const avatarSrc = path.join(vaultRoot, "attachments", "picture.jpg")
  if (fs.existsSync(avatarSrc))
    fs.copyFileSync(avatarSrc, path.join(destRoot, "avatar.jpg"))
}

function resetGenerated() {
  fs.rmSync(path.join(valaxyRoot, "pages", "posts"), { recursive: true, force: true })
  fs.rmSync(path.join(valaxyRoot, "pages", "index.md"), { force: true })
  fs.rmSync(path.join(valaxyRoot, "pages", "posts", "忽略不计.md"), { force: true })
  fs.rmSync(path.join(valaxyRoot, "public", "attachments"), { recursive: true, force: true })
  fs.mkdirSync(path.join(valaxyRoot, "pages", "posts"), { recursive: true })
  fs.mkdirSync(path.join(valaxyRoot, "public"), { recursive: true })
}

function main() {
  if (!fs.existsSync(vaultRoot)) throw new Error(`vault not found: ${vaultRoot}`)
  resetGenerated()

  const files = walk(vaultRoot).map(toPosix)
  const index = buildIndex(files)
  copyAttachments(index)

  let count = 0
  for (const note of index.notes) {
    if (note === "index.md") {
      // Yun 主题自带首页；把仓库首页诗稿放到文章列表，避免覆盖主题首页
      writeNote(note, "pages/posts/忽略不计.md", index, { title: "忽略不计", categories: "随想" })
      count += 1
      continue
    }
    writeNote(note, path.posix.join("pages/posts", `${safeRel(stripExt(note))}.md`), index)
    count += 1
  }

  console.log(`prepared ${count} posts from ${vaultRoot}`)
}

main()
