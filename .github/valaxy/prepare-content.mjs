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

function yamlEscape(value) {
  const text = String(value)
  if (text === "") return '""'
  if (/[:#{}[\],&*?|<>=!%@`]/.test(text) || /^\s|\s$/.test(text))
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

// Valaxy SSG 会把路径中的 `.` 当成扩展名，目录/文件名里的点需要先替换掉
function safeRel(relPath) {
  return relPath
    .split("/")
    .map((segment) => segment.replaceAll(".", "-"))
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

function noteHref(noteRel) {
  if (noteRel === "index.md") return encodeHref("posts/忽略不计")
  return encodeHref(`posts/${safeRel(stripExt(noteRel))}`)
}

function convertOutsideCode(text, convert) {
  const parts = text.split(/(```[\s\S]*?```|`[^`]*`)/g)
  return parts
    .map((part, i) => (i % 2 === 1 ? part : convert(part)))
    .join("")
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

    out = out.replace(/#?\[\[([^\]|#]+)(?:#([^\]|]+))?(?:\|([^\]]+))?\]\]/g, (full, target, heading, alias) => {
      const note = resolveNote(target, currentRel, index)
      const label = alias || target
      if (!note) return alias || target
      let href = noteHref(note)
      if (heading) href += `#${encodeURIComponent(heading.trim())}`
      return `[${label}](${href})`
    })

    // 把并非真实地址的 Markdown 链接还原成正文，避免被当成站内死链
    out = out.replace(/(!?)\[([^\]]*)\]\(([^)]+)\)/g, (full, bang, text, href) => {
      if (bang) return full
      const target = href.trim()
      if (/^(https?:|mailto:|tel:|#|\/)/i.test(target)) return full
      if (/^(?:\.\.?\/)/.test(target)) return full
      if (/\.(?:md|html?|png|jpe?g|gif|webp|svg|pdf)(?:[?#].*)?$/i.test(target)) return full
      return `${text}（${target}）`
    })

    return out
  })
}

function writeNote(srcRel, destRel, index, extra = {}) {
  const src = path.join(vaultRoot, srcRel)
  const dest = path.join(valaxyRoot, destRel)
  fs.mkdirSync(path.dirname(dest), { recursive: true })

  const original = fs.readFileSync(src, "utf8")
  const parsed = parseFrontmatter(original)
  const title = extra.title || parsed.data.title || path.posix.basename(stripExt(srcRel))
  const date = parsed.data.date || gitDate(srcRel)
  const category = extra.categories || folderCategories(srcRel)
  const converted = convertMarkdown(parsed.body, srcRel, index)

  const lines = ["---", `title: ${yamlEscape(title)}`, `date: ${date}`]
  if (extra.layout) lines.push(`layout: ${extra.layout}`)
  appendCategories(lines, category)
  if (parsed.data.read) lines.push("tags:", "  - 已读")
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

  const avatarSrc = path.join(vaultRoot, "attachments", "ignore.jpeg")
  if (fs.existsSync(avatarSrc))
    fs.copyFileSync(avatarSrc, path.join(destRoot, "avatar.jpeg"))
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
