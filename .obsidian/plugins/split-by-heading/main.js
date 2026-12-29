var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// main.ts
var main_exports = {};
__export(main_exports, {
  default: () => SplitByHeadingPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");

// src/logic.ts
var HEADING = /^ {0,3}(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/;
var FENCE = /^ {0,3}(`{3,}|~{3,})/;
function findHeadings(text2) {
  const out = [];
  let offset = 0;
  let fence = null;
  let inFront = false;
  const lines = text2.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineEnd = offset + line.length;
    const clean = line.replace(/\r$/, "");
    if (i === 0 && clean === "---") {
      inFront = true;
    } else if (inFront) {
      if (clean === "---" || clean === "...")
        inFront = false;
    } else if (fence) {
      const m = FENCE.exec(clean);
      if (m && m[1][0] === fence[0] && m[1].length >= fence.length && clean.trim() === m[1])
        fence = null;
    } else {
      const f = FENCE.exec(clean);
      if (f) {
        fence = f[1];
      } else {
        const m = HEADING.exec(clean);
        if (m)
          out.push({ level: m[1].length, text: m[2].trim(), from: offset, lineEnd: offset + clean.length });
      }
    }
    offset = lineEnd + 1;
  }
  return out;
}
function levelCounts(text2) {
  var _a;
  const counts = /* @__PURE__ */ new Map();
  for (const h of findHeadings(text2))
    counts.set(h.level, ((_a = counts.get(h.level)) != null ? _a : 0) + 1);
  return new Map([...counts].sort((a, b) => a[0] - b[0]));
}
function build(text2, headings, index) {
  const h = headings[index];
  let end = text2.length;
  for (let j = index + 1; j < headings.length; j++) {
    if (headings[j].level <= h.level) {
      end = headings[j].from;
      break;
    }
  }
  const raw = text2.slice(h.from, end).replace(/\s+$/, "");
  const body = text2.slice(Math.min(h.lineEnd + 1, h.from + raw.length), h.from + raw.length).replace(/^(?:[ \t\r]*\n)+/, "").replace(/\s+$/, "");
  return { title: h.text, level: h.level, from: h.from, to: h.from + raw.length, body };
}
function sectionsAtLevel(text2, level) {
  const headings = findHeadings(text2);
  const out = [];
  headings.forEach((h, i) => {
    if (h.level === level)
      out.push(build(text2, headings, i));
  });
  return out;
}
function sectionAt(text2, offset) {
  const headings = findHeadings(text2);
  let found = -1;
  headings.forEach((h, i) => {
    if (h.from <= offset)
      found = i;
  });
  return found < 0 ? null : build(text2, headings, found);
}
function plainTitle(text2) {
  return text2.replace(/!?\[\[([^\]|]*)\|([^\]]*)\]\]/g, "$2").replace(/!?\[\[([^\]]*)\]\]/g, "$1").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/<[^>]+>/g, "").replace(/(\*\*|__|==|~~|\*|`)/g, "").trim();
}
function safeFileName(title) {
  const name = plainTitle(title).replace(/[\\/:*?"<>|#^[\]]/g, " ").replace(/\s+/g, " ").replace(/^[. ]+|[. ]+$/g, "").slice(0, 100).trim();
  if (!name)
    return "Untitled";
  return /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(name) ? `${name}_` : name;
}
function noteNames(titles, exists) {
  const used = /* @__PURE__ */ new Set();
  const taken = (n) => used.has(n.toLowerCase()) || exists(n);
  return titles.map((title) => {
    const base = safeFileName(title);
    let name = base;
    for (let n = 2; taken(name); n++)
      name = `${base} ${n}`;
    used.add(name.toLowerCase());
    return name;
  });
}
function noteContent(section) {
  return section.body ? section.body + "\n" : "";
}
function buildChanges(text2, sections, links, leave) {
  return sections.map((s, i) => {
    if (leave === "nothing") {
      const to = text2[s.to] === "\n" ? s.to + 1 : text2.startsWith("\r\n", s.to) ? s.to + 2 : s.to;
      return { from: s.from, to, insert: "" };
    }
    return { from: s.from, to: s.to, insert: (leave === "embed" ? "!" : "") + links[i] };
  });
}
var WIKI_LINE = /^\s*!?\[\[([^\]|#^]+)(?:[#^][^\]|]*)?(?:\|[^\]]*)?\]\]\s*$/;
var MD_LINE = /^\s*!?\[[^\]]*\]\(([^)\s]+?)(?:\.md)?(?:#[^)\s]*)?\)\s*$/;
function findLinkLines(text2, from = 0, to = text2.length) {
  var _a;
  const headings = findHeadings(text2);
  const out = [];
  let offset = 0;
  let fence = null;
  let inFront = false;
  const lines = text2.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.replace(/\r$/, "");
    const start = offset;
    const end = offset + line.length;
    offset += raw.length + 1;
    if (i === 0 && line === "---") {
      inFront = true;
      continue;
    }
    if (inFront) {
      if (line === "---" || line === "...")
        inFront = false;
      continue;
    }
    const f = FENCE.exec(line);
    if (fence) {
      if (f && f[1][0] === fence[0] && f[1].length >= fence.length && line.trim() === f[1])
        fence = null;
      continue;
    }
    if (f) {
      fence = f[1];
      continue;
    }
    if (end < from || start > to)
      continue;
    const m = (_a = WIKI_LINE.exec(line)) != null ? _a : MD_LINE.exec(line);
    if (!m)
      continue;
    let target = m[1].trim();
    try {
      target = decodeURIComponent(target);
    } catch (e) {
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(target))
      continue;
    let above = 0;
    for (const h of headings)
      if (h.from < start)
        above = h.level;
    out.push({ from: start, to: end, target, level: above ? Math.min(above + 1, 6) : 2 });
  }
  return out;
}
function mergeBody(content) {
  const m = /^---[ \t]*\r?\n[\s\S]*?\r?\n(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/.exec(content);
  return (m ? content.slice(m[0].length) : content).replace(/^(?:[ \t\r]*\n)+/, "").replace(/\s+$/, "");
}
function mergedSection(level, title, body) {
  return `${"#".repeat(level)} ${title}${body ? "\n\n" + body : ""}`;
}

// src/locales/de.ts
var de = {
  "command.splitByLevel": "Notiz nach \xDCberschriften teilen (Ebene w\xE4hlen)",
  "command.splitHere": "Notiz hier teilen (\xDCberschrift dar\xFCber)",
  "command.mergeBack": "Verlinkte Notizen wieder in diese Notiz zusammenf\xFChren",
  "picker.placeholder": "Bei welcher \xDCberschriftenebene teilen?",
  "picker.level.one": "\xDCberschrift {level} ({count} Notiz)",
  "picker.level.other": "\xDCberschrift {level} ({count} Notizen)",
  "notice.clickUnder": "Klicke zuerst unter eine \xDCberschrift.",
  "notice.noHeadings": "Diese Notiz hat keine \xDCberschriften.",
  "notice.createFailed": "Die Notizen konnten nicht erstellt werden: {error}",
  "notice.changedSplit": "Die Notiz hat sich w\xE4hrend des Teilens ge\xE4ndert. Es wurde nichts ge\xE4ndert; versuche es erneut.",
  "notice.split.one": "In {count} Notiz geteilt. R\xFCckg\xE4ngig stellt nur die Ausgangsnotiz wieder her.",
  "notice.split.other": "In {count} Notizen geteilt. R\xFCckg\xE4ngig stellt nur die Ausgangsnotiz wieder her.",
  "notice.noLinkLines": "Es wurden keine Zeilen gefunden, die nur einen Link auf eine andere Notiz enthalten.",
  "notice.changedMerge": "Die Notiz hat sich w\xE4hrend des Zusammenf\xFChrens ge\xE4ndert. Es wurde nichts ge\xE4ndert; versuche es erneut.",
  "notice.merged.one": "{count} Notiz zusammengef\xFChrt.",
  "notice.merged.other": "{count} Notizen zusammengef\xFChrt.",
  "notice.mergedKept.one": "{count} Notiz zusammengef\xFChrt. Die zusammengef\xFChrten Notizen wurden behalten.",
  "notice.mergedKept.other": "{count} Notizen zusammengef\xFChrt. Die zusammengef\xFChrten Notizen wurden behalten.",
  "settings.folder.name": "Ordner f\xFCr die neuen Notizen",
  "settings.folder.desc": "Leer lassen, um sie neben der geteilten Notiz anzulegen. Der Ordner wird erstellt, falls er nicht existiert.",
  "settings.folder.placeholder": "Derselbe Ordner wie die Notiz",
  "settings.leave.name": "Was die Ausgangsnotiz beh\xE4lt",
  "settings.leave.desc": "An der Stelle eines Abschnitts erh\xE4lt die Ausgangsnotiz einen Link auf die neue Notiz, eine Einbettung oder nichts.",
  "settings.leave.link": "Ein Link",
  "settings.leave.embed": "Eine Einbettung",
  "settings.leave.nothing": "Nichts",
  "settings.trash.name": "Notizen nach dem Zusammenf\xFChren in den Papierkorb legen",
  "settings.trash.desc": "Der Befehl \u201EVerlinkte Notizen wieder in diese Notiz zusammenf\xFChren\u201C kann die zusammengef\xFChrten Notizen in den Papierkorb legen. Standardm\xE4\xDFig aus."
};
var de_default = de;

// src/locales/en.ts
var en = {
  // Commands
  "command.splitByLevel": "Split note by headings (pick level)",
  "command.splitHere": "Split note here (heading above)",
  "command.mergeBack": "Merge linked notes back into this note",
  // Level picker
  "picker.placeholder": "Split at which heading level?",
  "picker.level.one": "Heading {level} ({count} note)",
  "picker.level.other": "Heading {level} ({count} notes)",
  // Notices
  "notice.clickUnder": "Click under a heading first.",
  "notice.noHeadings": "This note has no headings.",
  "notice.createFailed": "Could not create the notes: {error}",
  "notice.changedSplit": "The note changed while splitting. Nothing was changed; try again.",
  "notice.split.one": "Split into {count} note. Undo restores the source note only.",
  "notice.split.other": "Split into {count} notes. Undo restores the source note only.",
  "notice.noLinkLines": "No lines with only a link to another note were found.",
  "notice.changedMerge": "The note changed while merging. Nothing was changed; try again.",
  "notice.merged.one": "Merged {count} note.",
  "notice.merged.other": "Merged {count} notes.",
  "notice.mergedKept.one": "Merged {count} note. The merged notes were kept.",
  "notice.mergedKept.other": "Merged {count} notes. The merged notes were kept.",
  // Settings
  "settings.folder.name": "Folder for the new notes",
  "settings.folder.desc": "Leave empty to create them next to the note being split. The folder is created if it does not exist.",
  "settings.folder.placeholder": "Same folder as the note",
  "settings.leave.name": "What the source note keeps",
  "settings.leave.desc": "Where a section was, the source gets a link to the new note, an embed of it, or nothing.",
  "settings.leave.link": "A link",
  "settings.leave.embed": "An embed",
  "settings.leave.nothing": "Nothing",
  "settings.trash.name": "Trash notes after merging them back",
  "settings.trash.desc": 'The command "Merge linked notes back into this note" can move the notes it merged to the trash. Off by default.'
};
var en_default = en;

// src/locales/es.ts
var es = {
  "command.splitByLevel": "Dividir la nota por encabezados (elegir nivel)",
  "command.splitHere": "Dividir la nota aqu\xED (encabezado superior)",
  "command.mergeBack": "Fusionar de nuevo las notas enlazadas en esta nota",
  "picker.placeholder": "\xBFEn qu\xE9 nivel de encabezado dividir?",
  "picker.level.one": "Encabezado {level} ({count} nota)",
  "picker.level.other": "Encabezado {level} ({count} notas)",
  "notice.clickUnder": "Haz clic primero debajo de un encabezado.",
  "notice.noHeadings": "Esta nota no tiene encabezados.",
  "notice.createFailed": "No se pudieron crear las notas: {error}",
  "notice.changedSplit": "La nota cambi\xF3 durante la divisi\xF3n. No se modific\xF3 nada; int\xE9ntalo de nuevo.",
  "notice.split.one": "Dividida en {count} nota. Deshacer solo restaura la nota de origen.",
  "notice.split.other": "Dividida en {count} notas. Deshacer solo restaura la nota de origen.",
  "notice.noLinkLines": "No se encontraron l\xEDneas con solo un enlace a otra nota.",
  "notice.changedMerge": "La nota cambi\xF3 durante la fusi\xF3n. No se modific\xF3 nada; int\xE9ntalo de nuevo.",
  "notice.merged.one": "{count} nota fusionada.",
  "notice.merged.other": "{count} notas fusionadas.",
  "notice.mergedKept.one": "{count} nota fusionada. Las notas fusionadas se conservaron.",
  "notice.mergedKept.other": "{count} notas fusionadas. Las notas fusionadas se conservaron.",
  "settings.folder.name": "Carpeta para las notas nuevas",
  "settings.folder.desc": "D\xE9jalo vac\xEDo para crearlas junto a la nota que se divide. La carpeta se crea si no existe.",
  "settings.folder.placeholder": "La misma carpeta que la nota",
  "settings.leave.name": "Qu\xE9 conserva la nota de origen",
  "settings.leave.desc": "En el lugar donde estaba una secci\xF3n, la nota de origen recibe un enlace a la nota nueva, una incrustaci\xF3n o nada.",
  "settings.leave.link": "Un enlace",
  "settings.leave.embed": "Una incrustaci\xF3n",
  "settings.leave.nothing": "Nada",
  "settings.trash.name": "Enviar las notas a la papelera tras fusionarlas",
  "settings.trash.desc": "El comando \xABFusionar de nuevo las notas enlazadas en esta nota\xBB puede mandar a la papelera las notas que fusion\xF3. Desactivado por defecto."
};
var es_default = es;

// src/locales/fr.ts
var fr = {
  "command.splitByLevel": "Diviser la note par titres (choisir le niveau)",
  "command.splitHere": "Diviser la note ici (titre au-dessus)",
  "command.mergeBack": "Fusionner les notes li\xE9es dans cette note",
  "picker.placeholder": "Diviser \xE0 quel niveau de titre ?",
  "picker.level.one": "Titre {level} ({count} note)",
  "picker.level.other": "Titre {level} ({count} notes)",
  "notice.clickUnder": "Cliquez d'abord sous un titre.",
  "notice.noHeadings": "Cette note n'a aucun titre.",
  "notice.createFailed": "Impossible de cr\xE9er les notes : {error}",
  "notice.changedSplit": "La note a chang\xE9 pendant la division. Rien n'a \xE9t\xE9 modifi\xE9 ; r\xE9essayez.",
  "notice.split.one": "Divis\xE9e en {count} note. Annuler ne restaure que la note d'origine.",
  "notice.split.other": "Divis\xE9e en {count} notes. Annuler ne restaure que la note d'origine.",
  "notice.noLinkLines": "Aucune ligne contenant uniquement un lien vers une autre note n'a \xE9t\xE9 trouv\xE9e.",
  "notice.changedMerge": "La note a chang\xE9 pendant la fusion. Rien n'a \xE9t\xE9 modifi\xE9 ; r\xE9essayez.",
  "notice.merged.one": "{count} note fusionn\xE9e.",
  "notice.merged.other": "{count} notes fusionn\xE9es.",
  "notice.mergedKept.one": "{count} note fusionn\xE9e. Les notes fusionn\xE9es ont \xE9t\xE9 conserv\xE9es.",
  "notice.mergedKept.other": "{count} notes fusionn\xE9es. Les notes fusionn\xE9es ont \xE9t\xE9 conserv\xE9es.",
  "settings.folder.name": "Dossier des nouvelles notes",
  "settings.folder.desc": "Laissez vide pour les cr\xE9er \xE0 c\xF4t\xE9 de la note divis\xE9e. Le dossier est cr\xE9\xE9 s'il n'existe pas.",
  "settings.folder.placeholder": "Le m\xEAme dossier que la note",
  "settings.leave.name": "Ce que garde la note d'origine",
  "settings.leave.desc": "\xC0 l'emplacement d'une section, la note d'origine re\xE7oit un lien vers la nouvelle note, une int\xE9gration, ou rien.",
  "settings.leave.link": "Un lien",
  "settings.leave.embed": "Une int\xE9gration",
  "settings.leave.nothing": "Rien",
  "settings.trash.name": "Mettre les notes \xE0 la corbeille apr\xE8s fusion",
  "settings.trash.desc": "La commande \xAB Fusionner les notes li\xE9es dans cette note \xBB peut mettre \xE0 la corbeille les notes fusionn\xE9es. D\xE9sactiv\xE9 par d\xE9faut."
};
var fr_default = fr;

// src/locales/ja.ts
var ja = {
  "command.splitByLevel": "\u898B\u51FA\u3057\u3067\u30CE\u30FC\u30C8\u3092\u5206\u5272\uFF08\u30EC\u30D9\u30EB\u3092\u9078\u629E\uFF09",
  "command.splitHere": "\u3053\u3053\u3067\u30CE\u30FC\u30C8\u3092\u5206\u5272\uFF08\u76F4\u4E0A\u306E\u898B\u51FA\u3057\uFF09",
  "command.mergeBack": "\u30EA\u30F3\u30AF\u5148\u306E\u30CE\u30FC\u30C8\u3092\u3053\u306E\u30CE\u30FC\u30C8\u306B\u7D71\u5408",
  "picker.placeholder": "\u3069\u306E\u898B\u51FA\u3057\u30EC\u30D9\u30EB\u3067\u5206\u5272\u3057\u307E\u3059\u304B\uFF1F",
  "picker.level.one": "\u898B\u51FA\u3057 {level}\uFF08\u30CE\u30FC\u30C8 {count} \u4EF6\uFF09",
  "picker.level.other": "\u898B\u51FA\u3057 {level}\uFF08\u30CE\u30FC\u30C8 {count} \u4EF6\uFF09",
  "notice.clickUnder": "\u5148\u306B\u898B\u51FA\u3057\u306E\u4E0B\u3092\u30AF\u30EA\u30C3\u30AF\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  "notice.noHeadings": "\u3053\u306E\u30CE\u30FC\u30C8\u306B\u306F\u898B\u51FA\u3057\u304C\u3042\u308A\u307E\u305B\u3093\u3002",
  "notice.createFailed": "\u30CE\u30FC\u30C8\u3092\u4F5C\u6210\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F\uFF1A{error}",
  "notice.changedSplit": "\u5206\u5272\u4E2D\u306B\u30CE\u30FC\u30C8\u304C\u5909\u66F4\u3055\u308C\u307E\u3057\u305F\u3002\u4F55\u3082\u5909\u66F4\u3055\u308C\u3066\u3044\u307E\u305B\u3093\u3002\u3082\u3046\u4E00\u5EA6\u304A\u8A66\u3057\u304F\u3060\u3055\u3044\u3002",
  "notice.split.one": "{count} \u4EF6\u306E\u30CE\u30FC\u30C8\u306B\u5206\u5272\u3057\u307E\u3057\u305F\u3002\u5143\u306B\u623B\u3059\u3068\u5143\u306E\u30CE\u30FC\u30C8\u3060\u3051\u304C\u5FA9\u5143\u3055\u308C\u307E\u3059\u3002",
  "notice.split.other": "{count} \u4EF6\u306E\u30CE\u30FC\u30C8\u306B\u5206\u5272\u3057\u307E\u3057\u305F\u3002\u5143\u306B\u623B\u3059\u3068\u5143\u306E\u30CE\u30FC\u30C8\u3060\u3051\u304C\u5FA9\u5143\u3055\u308C\u307E\u3059\u3002",
  "notice.noLinkLines": "\u4ED6\u306E\u30CE\u30FC\u30C8\u3078\u306E\u30EA\u30F3\u30AF\u3060\u3051\u306E\u884C\u306F\u898B\u3064\u304B\u308A\u307E\u305B\u3093\u3067\u3057\u305F\u3002",
  "notice.changedMerge": "\u7D71\u5408\u4E2D\u306B\u30CE\u30FC\u30C8\u304C\u5909\u66F4\u3055\u308C\u307E\u3057\u305F\u3002\u4F55\u3082\u5909\u66F4\u3055\u308C\u3066\u3044\u307E\u305B\u3093\u3002\u3082\u3046\u4E00\u5EA6\u304A\u8A66\u3057\u304F\u3060\u3055\u3044\u3002",
  "notice.merged.one": "{count} \u4EF6\u306E\u30CE\u30FC\u30C8\u3092\u7D71\u5408\u3057\u307E\u3057\u305F\u3002",
  "notice.merged.other": "{count} \u4EF6\u306E\u30CE\u30FC\u30C8\u3092\u7D71\u5408\u3057\u307E\u3057\u305F\u3002",
  "notice.mergedKept.one": "{count} \u4EF6\u306E\u30CE\u30FC\u30C8\u3092\u7D71\u5408\u3057\u307E\u3057\u305F\u3002\u7D71\u5408\u3057\u305F\u30CE\u30FC\u30C8\u306F\u6B8B\u3057\u3066\u3042\u308A\u307E\u3059\u3002",
  "notice.mergedKept.other": "{count} \u4EF6\u306E\u30CE\u30FC\u30C8\u3092\u7D71\u5408\u3057\u307E\u3057\u305F\u3002\u7D71\u5408\u3057\u305F\u30CE\u30FC\u30C8\u306F\u6B8B\u3057\u3066\u3042\u308A\u307E\u3059\u3002",
  "settings.folder.name": "\u65B0\u3057\u3044\u30CE\u30FC\u30C8\u306E\u30D5\u30A9\u30EB\u30C0\u30FC",
  "settings.folder.desc": "\u7A7A\u6B04\u306E\u5834\u5408\u306F\u3001\u5206\u5272\u3059\u308B\u30CE\u30FC\u30C8\u3068\u540C\u3058\u5834\u6240\u306B\u4F5C\u6210\u3057\u307E\u3059\u3002\u30D5\u30A9\u30EB\u30C0\u30FC\u304C\u306A\u3051\u308C\u3070\u4F5C\u6210\u3055\u308C\u307E\u3059\u3002",
  "settings.folder.placeholder": "\u30CE\u30FC\u30C8\u3068\u540C\u3058\u30D5\u30A9\u30EB\u30C0\u30FC",
  "settings.leave.name": "\u5143\u306E\u30CE\u30FC\u30C8\u306B\u6B8B\u3059\u3082\u306E",
  "settings.leave.desc": "\u30BB\u30AF\u30B7\u30E7\u30F3\u304C\u3042\u3063\u305F\u5834\u6240\u306B\u3001\u65B0\u3057\u3044\u30CE\u30FC\u30C8\u3078\u306E\u30EA\u30F3\u30AF\u3001\u57CB\u3081\u8FBC\u307F\u3001\u307E\u305F\u306F\u4F55\u3082\u6B8B\u3057\u307E\u305B\u3093\u3002",
  "settings.leave.link": "\u30EA\u30F3\u30AF",
  "settings.leave.embed": "\u57CB\u3081\u8FBC\u307F",
  "settings.leave.nothing": "\u306A\u3057",
  "settings.trash.name": "\u7D71\u5408\u5F8C\u306B\u30CE\u30FC\u30C8\u3092\u30B4\u30DF\u7BB1\u3078\u79FB\u52D5",
  "settings.trash.desc": "\u30B3\u30DE\u30F3\u30C9\u300C\u30EA\u30F3\u30AF\u5148\u306E\u30CE\u30FC\u30C8\u3092\u3053\u306E\u30CE\u30FC\u30C8\u306B\u7D71\u5408\u300D\u306F\u3001\u7D71\u5408\u3057\u305F\u30CE\u30FC\u30C8\u3092\u30B4\u30DF\u7BB1\u3078\u79FB\u52D5\u3067\u304D\u307E\u3059\u3002\u65E2\u5B9A\u3067\u306F\u30AA\u30D5\u3067\u3059\u3002"
};
var ja_default = ja;

// src/locales/ko.ts
var ko = {
  "command.splitByLevel": "\uC81C\uBAA9\uC73C\uB85C \uB178\uD2B8 \uB098\uB204\uAE30 (\uC218\uC900 \uC120\uD0DD)",
  "command.splitHere": "\uC5EC\uAE30\uC11C \uB178\uD2B8 \uB098\uB204\uAE30 (\uC704\uC758 \uC81C\uBAA9)",
  "command.mergeBack": "\uC5F0\uACB0\uB41C \uB178\uD2B8\uB97C \uC774 \uB178\uD2B8\uB85C \uB2E4\uC2DC \uBCD1\uD569",
  "picker.placeholder": "\uC5B4\uB290 \uC81C\uBAA9 \uC218\uC900\uC5D0\uC11C \uB098\uB20C\uAE4C\uC694?",
  "picker.level.one": "\uC81C\uBAA9 {level} (\uB178\uD2B8 {count}\uAC1C)",
  "picker.level.other": "\uC81C\uBAA9 {level} (\uB178\uD2B8 {count}\uAC1C)",
  "notice.clickUnder": "\uBA3C\uC800 \uC81C\uBAA9 \uC544\uB798\uB97C \uD074\uB9AD\uD558\uC138\uC694.",
  "notice.noHeadings": "\uC774 \uB178\uD2B8\uC5D0\uB294 \uC81C\uBAA9\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.",
  "notice.createFailed": "\uB178\uD2B8\uB97C \uB9CC\uB4E4 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4: {error}",
  "notice.changedSplit": "\uB098\uB204\uB294 \uB3D9\uC548 \uB178\uD2B8\uAC00 \uBC14\uB00C\uC5C8\uC2B5\uB2C8\uB2E4. \uC544\uBB34\uAC83\uB3C4 \uBCC0\uACBD\uB418\uC9C0 \uC54A\uC558\uC73C\uB2C8 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694.",
  "notice.split.one": "\uB178\uD2B8 {count}\uAC1C\uB85C \uB098\uB234\uC2B5\uB2C8\uB2E4. \uC2E4\uD589 \uCDE8\uC18C\uD558\uBA74 \uC6D0\uBCF8 \uB178\uD2B8\uB9CC \uBCF5\uC6D0\uB429\uB2C8\uB2E4.",
  "notice.split.other": "\uB178\uD2B8 {count}\uAC1C\uB85C \uB098\uB234\uC2B5\uB2C8\uB2E4. \uC2E4\uD589 \uCDE8\uC18C\uD558\uBA74 \uC6D0\uBCF8 \uB178\uD2B8\uB9CC \uBCF5\uC6D0\uB429\uB2C8\uB2E4.",
  "notice.noLinkLines": "\uB2E4\uB978 \uB178\uD2B8\uB85C\uC758 \uB9C1\uD06C\uB9CC \uC788\uB294 \uC904\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.",
  "notice.changedMerge": "\uBCD1\uD569\uD558\uB294 \uB3D9\uC548 \uB178\uD2B8\uAC00 \uBC14\uB00C\uC5C8\uC2B5\uB2C8\uB2E4. \uC544\uBB34\uAC83\uB3C4 \uBCC0\uACBD\uB418\uC9C0 \uC54A\uC558\uC73C\uB2C8 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694.",
  "notice.merged.one": "\uB178\uD2B8 {count}\uAC1C\uB97C \uBCD1\uD569\uD588\uC2B5\uB2C8\uB2E4.",
  "notice.merged.other": "\uB178\uD2B8 {count}\uAC1C\uB97C \uBCD1\uD569\uD588\uC2B5\uB2C8\uB2E4.",
  "notice.mergedKept.one": "\uB178\uD2B8 {count}\uAC1C\uB97C \uBCD1\uD569\uD588\uC2B5\uB2C8\uB2E4. \uBCD1\uD569\uB41C \uB178\uD2B8\uB294 \uADF8\uB300\uB85C \uB450\uC5C8\uC2B5\uB2C8\uB2E4.",
  "notice.mergedKept.other": "\uB178\uD2B8 {count}\uAC1C\uB97C \uBCD1\uD569\uD588\uC2B5\uB2C8\uB2E4. \uBCD1\uD569\uB41C \uB178\uD2B8\uB294 \uADF8\uB300\uB85C \uB450\uC5C8\uC2B5\uB2C8\uB2E4.",
  "settings.folder.name": "\uC0C8 \uB178\uD2B8 \uD3F4\uB354",
  "settings.folder.desc": "\uBE44\uC6CC \uB450\uBA74 \uB098\uB204\uB294 \uB178\uD2B8 \uC606\uC5D0 \uB9CC\uB4ED\uB2C8\uB2E4. \uD3F4\uB354\uAC00 \uC5C6\uC73C\uBA74 \uC0C8\uB85C \uB9CC\uB4ED\uB2C8\uB2E4.",
  "settings.folder.placeholder": "\uB178\uD2B8\uC640 \uAC19\uC740 \uD3F4\uB354",
  "settings.leave.name": "\uC6D0\uBCF8 \uB178\uD2B8\uC5D0 \uB0A8\uAE30\uB294 \uAC83",
  "settings.leave.desc": "\uC139\uC158\uC774 \uC788\uB358 \uC790\uB9AC\uC5D0 \uC0C8 \uB178\uD2B8\uB85C\uC758 \uB9C1\uD06C\uB098 \uC784\uBCA0\uB4DC\uB97C \uB123\uAC70\uB098, \uC544\uBB34\uAC83\uB3C4 \uB123\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.",
  "settings.leave.link": "\uB9C1\uD06C",
  "settings.leave.embed": "\uC784\uBCA0\uB4DC",
  "settings.leave.nothing": "\uC5C6\uC74C",
  "settings.trash.name": "\uBCD1\uD569 \uD6C4 \uB178\uD2B8\uB97C \uD734\uC9C0\uD1B5\uC73C\uB85C \uC774\uB3D9",
  "settings.trash.desc": '"\uC5F0\uACB0\uB41C \uB178\uD2B8\uB97C \uC774 \uB178\uD2B8\uB85C \uB2E4\uC2DC \uBCD1\uD569" \uBA85\uB839\uC740 \uBCD1\uD569\uD55C \uB178\uD2B8\uB97C \uD734\uC9C0\uD1B5\uC73C\uB85C \uC62E\uAE38 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uAE30\uBCF8\uAC12\uC740 \uAEBC\uC9D0\uC785\uB2C8\uB2E4.'
};
var ko_default = ko;

// src/locales/pt-BR.ts
var ptBR = {
  "command.splitByLevel": "Dividir a nota por t\xEDtulos (escolher n\xEDvel)",
  "command.splitHere": "Dividir a nota aqui (t\xEDtulo acima)",
  "command.mergeBack": "Mesclar as notas vinculadas de volta nesta nota",
  "picker.placeholder": "Dividir em qual n\xEDvel de t\xEDtulo?",
  "picker.level.one": "T\xEDtulo {level} ({count} nota)",
  "picker.level.other": "T\xEDtulo {level} ({count} notas)",
  "notice.clickUnder": "Clique primeiro abaixo de um t\xEDtulo.",
  "notice.noHeadings": "Esta nota n\xE3o tem t\xEDtulos.",
  "notice.createFailed": "N\xE3o foi poss\xEDvel criar as notas: {error}",
  "notice.changedSplit": "A nota mudou durante a divis\xE3o. Nada foi alterado; tente de novo.",
  "notice.split.one": "Dividida em {count} nota. Desfazer restaura apenas a nota de origem.",
  "notice.split.other": "Dividida em {count} notas. Desfazer restaura apenas a nota de origem.",
  "notice.noLinkLines": "Nenhuma linha com apenas um link para outra nota foi encontrada.",
  "notice.changedMerge": "A nota mudou durante a mesclagem. Nada foi alterado; tente de novo.",
  "notice.merged.one": "{count} nota mesclada.",
  "notice.merged.other": "{count} notas mescladas.",
  "notice.mergedKept.one": "{count} nota mesclada. As notas mescladas foram mantidas.",
  "notice.mergedKept.other": "{count} notas mescladas. As notas mescladas foram mantidas.",
  "settings.folder.name": "Pasta das novas notas",
  "settings.folder.desc": "Deixe vazio para cri\xE1-las ao lado da nota dividida. A pasta \xE9 criada se n\xE3o existir.",
  "settings.folder.placeholder": "A mesma pasta da nota",
  "settings.leave.name": "O que a nota de origem mant\xE9m",
  "settings.leave.desc": "No lugar onde havia uma se\xE7\xE3o, a nota de origem recebe um link para a nova nota, uma incorpora\xE7\xE3o ou nada.",
  "settings.leave.link": "Um link",
  "settings.leave.embed": "Uma incorpora\xE7\xE3o",
  "settings.leave.nothing": "Nada",
  "settings.trash.name": "Enviar as notas para a lixeira ap\xF3s mescl\xE1-las",
  "settings.trash.desc": 'O comando "Mesclar as notas vinculadas de volta nesta nota" pode enviar para a lixeira as notas mescladas. Desativado por padr\xE3o.'
};
var pt_BR_default = ptBR;

// src/locales/ru.ts
var ru = {
  "command.splitByLevel": "\u0420\u0430\u0437\u0434\u0435\u043B\u0438\u0442\u044C \u0437\u0430\u043C\u0435\u0442\u043A\u0443 \u043F\u043E \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0430\u043C (\u0432\u044B\u0431\u0440\u0430\u0442\u044C \u0443\u0440\u043E\u0432\u0435\u043D\u044C)",
  "command.splitHere": "\u0420\u0430\u0437\u0434\u0435\u043B\u0438\u0442\u044C \u0437\u0430\u043C\u0435\u0442\u043A\u0443 \u0437\u0434\u0435\u0441\u044C (\u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A \u0432\u044B\u0448\u0435)",
  "command.mergeBack": "\u0412\u0435\u0440\u043D\u0443\u0442\u044C \u0441\u0432\u044F\u0437\u0430\u043D\u043D\u044B\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0432 \u044D\u0442\u0443 \u0437\u0430\u043C\u0435\u0442\u043A\u0443",
  "picker.placeholder": "\u041F\u043E \u043A\u0430\u043A\u043E\u043C\u0443 \u0443\u0440\u043E\u0432\u043D\u044E \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u0432 \u0440\u0430\u0437\u0434\u0435\u043B\u0438\u0442\u044C?",
  "picker.level.one": "\u0417\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A {level} (\u0437\u0430\u043C\u0435\u0442\u043E\u043A: {count})",
  "picker.level.other": "\u0417\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A {level} (\u0437\u0430\u043C\u0435\u0442\u043E\u043A: {count})",
  "notice.clickUnder": "\u0421\u043D\u0430\u0447\u0430\u043B\u0430 \u0449\u0451\u043B\u043A\u043D\u0438\u0442\u0435 \u043F\u043E\u0434 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u043C.",
  "notice.noHeadings": "\u0412 \u044D\u0442\u043E\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0435 \u043D\u0435\u0442 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u0432.",
  "notice.createFailed": "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0441\u043E\u0437\u0434\u0430\u0442\u044C \u0437\u0430\u043C\u0435\u0442\u043A\u0438: {error}",
  "notice.changedSplit": "\u0417\u0430\u043C\u0435\u0442\u043A\u0430 \u0438\u0437\u043C\u0435\u043D\u0438\u043B\u0430\u0441\u044C \u0432\u043E \u0432\u0440\u0435\u043C\u044F \u0440\u0430\u0437\u0434\u0435\u043B\u0435\u043D\u0438\u044F. \u041D\u0438\u0447\u0435\u0433\u043E \u043D\u0435 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u043E; \u043F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0435\u0449\u0451 \u0440\u0430\u0437.",
  "notice.split.one": "\u0420\u0430\u0437\u0434\u0435\u043B\u0435\u043D\u043E \u043D\u0430 \u0437\u0430\u043C\u0435\u0442\u043E\u043A: {count}. \u041E\u0442\u043C\u0435\u043D\u0430 \u0432\u043E\u0441\u0441\u0442\u0430\u043D\u0430\u0432\u043B\u0438\u0432\u0430\u0435\u0442 \u0442\u043E\u043B\u044C\u043A\u043E \u0438\u0441\u0445\u043E\u0434\u043D\u0443\u044E \u0437\u0430\u043C\u0435\u0442\u043A\u0443.",
  "notice.split.other": "\u0420\u0430\u0437\u0434\u0435\u043B\u0435\u043D\u043E \u043D\u0430 \u0437\u0430\u043C\u0435\u0442\u043E\u043A: {count}. \u041E\u0442\u043C\u0435\u043D\u0430 \u0432\u043E\u0441\u0441\u0442\u0430\u043D\u0430\u0432\u043B\u0438\u0432\u0430\u0435\u0442 \u0442\u043E\u043B\u044C\u043A\u043E \u0438\u0441\u0445\u043E\u0434\u043D\u0443\u044E \u0437\u0430\u043C\u0435\u0442\u043A\u0443.",
  "notice.noLinkLines": "\u041D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u043E \u0441\u0442\u0440\u043E\u043A, \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0449\u0438\u0445 \u0442\u043E\u043B\u044C\u043A\u043E \u0441\u0441\u044B\u043B\u043A\u0443 \u043D\u0430 \u0434\u0440\u0443\u0433\u0443\u044E \u0437\u0430\u043C\u0435\u0442\u043A\u0443.",
  "notice.changedMerge": "\u0417\u0430\u043C\u0435\u0442\u043A\u0430 \u0438\u0437\u043C\u0435\u043D\u0438\u043B\u0430\u0441\u044C \u0432\u043E \u0432\u0440\u0435\u043C\u044F \u043E\u0431\u044A\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u044F. \u041D\u0438\u0447\u0435\u0433\u043E \u043D\u0435 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u043E; \u043F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0435\u0449\u0451 \u0440\u0430\u0437.",
  "notice.merged.one": "\u041E\u0431\u044A\u0435\u0434\u0438\u043D\u0435\u043D\u043E \u0437\u0430\u043C\u0435\u0442\u043E\u043A: {count}.",
  "notice.merged.other": "\u041E\u0431\u044A\u0435\u0434\u0438\u043D\u0435\u043D\u043E \u0437\u0430\u043C\u0435\u0442\u043E\u043A: {count}.",
  "notice.mergedKept.one": "\u041E\u0431\u044A\u0435\u0434\u0438\u043D\u0435\u043D\u043E \u0437\u0430\u043C\u0435\u0442\u043E\u043A: {count}. \u041E\u0431\u044A\u0435\u0434\u0438\u043D\u0451\u043D\u043D\u044B\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u044B.",
  "notice.mergedKept.other": "\u041E\u0431\u044A\u0435\u0434\u0438\u043D\u0435\u043D\u043E \u0437\u0430\u043C\u0435\u0442\u043E\u043A: {count}. \u041E\u0431\u044A\u0435\u0434\u0438\u043D\u0451\u043D\u043D\u044B\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u044B.",
  "settings.folder.name": "\u041F\u0430\u043F\u043A\u0430 \u0434\u043B\u044F \u043D\u043E\u0432\u044B\u0445 \u0437\u0430\u043C\u0435\u0442\u043E\u043A",
  "settings.folder.desc": "\u041E\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u043F\u0443\u0441\u0442\u044B\u043C, \u0447\u0442\u043E\u0431\u044B \u0441\u043E\u0437\u0434\u0430\u0432\u0430\u0442\u044C \u0438\u0445 \u0440\u044F\u0434\u043E\u043C \u0441 \u0440\u0430\u0437\u0434\u0435\u043B\u044F\u0435\u043C\u043E\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u043E\u0439. \u0415\u0441\u043B\u0438 \u043F\u0430\u043F\u043A\u0438 \u043D\u0435\u0442, \u043E\u043D\u0430 \u0431\u0443\u0434\u0435\u0442 \u0441\u043E\u0437\u0434\u0430\u043D\u0430.",
  "settings.folder.placeholder": "\u0422\u0430 \u0436\u0435 \u043F\u0430\u043F\u043A\u0430, \u0447\u0442\u043E \u0438 \u0443 \u0437\u0430\u043C\u0435\u0442\u043A\u0438",
  "settings.leave.name": "\u0427\u0442\u043E \u043E\u0441\u0442\u0430\u0451\u0442\u0441\u044F \u0432 \u0438\u0441\u0445\u043E\u0434\u043D\u043E\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0435",
  "settings.leave.desc": "\u041D\u0430 \u043C\u0435\u0441\u0442\u0435 \u0440\u0430\u0437\u0434\u0435\u043B\u0430 \u0432 \u0438\u0441\u0445\u043E\u0434\u043D\u043E\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0435 \u043F\u043E\u044F\u0432\u0438\u0442\u0441\u044F \u0441\u0441\u044B\u043B\u043A\u0430 \u043D\u0430 \u043D\u043E\u0432\u0443\u044E \u0437\u0430\u043C\u0435\u0442\u043A\u0443, \u0432\u0441\u0442\u0440\u0430\u0438\u0432\u0430\u043D\u0438\u0435 \u0438\u043B\u0438 \u043D\u0438\u0447\u0435\u0433\u043E.",
  "settings.leave.link": "\u0421\u0441\u044B\u043B\u043A\u0430",
  "settings.leave.embed": "\u0412\u0441\u0442\u0440\u0430\u0438\u0432\u0430\u043D\u0438\u0435",
  "settings.leave.nothing": "\u041D\u0438\u0447\u0435\u0433\u043E",
  "settings.trash.name": "\u041E\u0442\u043F\u0440\u0430\u0432\u043B\u044F\u0442\u044C \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0432 \u043A\u043E\u0440\u0437\u0438\u043D\u0443 \u043F\u043E\u0441\u043B\u0435 \u043E\u0431\u044A\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u044F",
  "settings.trash.desc": "\u041A\u043E\u043C\u0430\u043D\u0434\u0430 \xAB\u0412\u0435\u0440\u043D\u0443\u0442\u044C \u0441\u0432\u044F\u0437\u0430\u043D\u043D\u044B\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0432 \u044D\u0442\u0443 \u0437\u0430\u043C\u0435\u0442\u043A\u0443\xBB \u043C\u043E\u0436\u0435\u0442 \u043E\u0442\u043F\u0440\u0430\u0432\u043B\u044F\u0442\u044C \u043E\u0431\u044A\u0435\u0434\u0438\u043D\u0451\u043D\u043D\u044B\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0432 \u043A\u043E\u0440\u0437\u0438\u043D\u0443. \u041F\u043E \u0443\u043C\u043E\u043B\u0447\u0430\u043D\u0438\u044E \u0432\u044B\u043A\u043B\u044E\u0447\u0435\u043D\u043E."
};
var ru_default = ru;

// src/locales/zh.ts
var zh = {
  "command.splitByLevel": "\u6309\u6807\u9898\u62C6\u5206\u7B14\u8BB0\uFF08\u9009\u62E9\u7EA7\u522B\uFF09",
  "command.splitHere": "\u5728\u6B64\u5904\u62C6\u5206\u7B14\u8BB0\uFF08\u4E0A\u65B9\u6807\u9898\uFF09",
  "command.mergeBack": "\u5C06\u94FE\u63A5\u7684\u7B14\u8BB0\u5408\u5E76\u56DE\u6B64\u7B14\u8BB0",
  "picker.placeholder": "\u6309\u54EA\u4E00\u7EA7\u6807\u9898\u62C6\u5206\uFF1F",
  "picker.level.one": "{level} \u7EA7\u6807\u9898\uFF08{count} \u7BC7\u7B14\u8BB0\uFF09",
  "picker.level.other": "{level} \u7EA7\u6807\u9898\uFF08{count} \u7BC7\u7B14\u8BB0\uFF09",
  "notice.clickUnder": "\u8BF7\u5148\u70B9\u51FB\u67D0\u4E2A\u6807\u9898\u4E0B\u65B9\u3002",
  "notice.noHeadings": "\u6B64\u7B14\u8BB0\u6CA1\u6709\u6807\u9898\u3002",
  "notice.createFailed": "\u65E0\u6CD5\u521B\u5EFA\u7B14\u8BB0\uFF1A{error}",
  "notice.changedSplit": "\u62C6\u5206\u8FC7\u7A0B\u4E2D\u7B14\u8BB0\u53D1\u751F\u4E86\u53D8\u5316\u3002\u672A\u505A\u4EFB\u4F55\u66F4\u6539\uFF0C\u8BF7\u91CD\u8BD5\u3002",
  "notice.split.one": "\u5DF2\u62C6\u5206\u4E3A {count} \u7BC7\u7B14\u8BB0\u3002\u64A4\u9500\u53EA\u4F1A\u6062\u590D\u6E90\u7B14\u8BB0\u3002",
  "notice.split.other": "\u5DF2\u62C6\u5206\u4E3A {count} \u7BC7\u7B14\u8BB0\u3002\u64A4\u9500\u53EA\u4F1A\u6062\u590D\u6E90\u7B14\u8BB0\u3002",
  "notice.noLinkLines": "\u6CA1\u6709\u627E\u5230\u4EC5\u5305\u542B\u6307\u5411\u5176\u4ED6\u7B14\u8BB0\u7684\u94FE\u63A5\u7684\u884C\u3002",
  "notice.changedMerge": "\u5408\u5E76\u8FC7\u7A0B\u4E2D\u7B14\u8BB0\u53D1\u751F\u4E86\u53D8\u5316\u3002\u672A\u505A\u4EFB\u4F55\u66F4\u6539\uFF0C\u8BF7\u91CD\u8BD5\u3002",
  "notice.merged.one": "\u5DF2\u5408\u5E76 {count} \u7BC7\u7B14\u8BB0\u3002",
  "notice.merged.other": "\u5DF2\u5408\u5E76 {count} \u7BC7\u7B14\u8BB0\u3002",
  "notice.mergedKept.one": "\u5DF2\u5408\u5E76 {count} \u7BC7\u7B14\u8BB0\u3002\u88AB\u5408\u5E76\u7684\u7B14\u8BB0\u5DF2\u4FDD\u7559\u3002",
  "notice.mergedKept.other": "\u5DF2\u5408\u5E76 {count} \u7BC7\u7B14\u8BB0\u3002\u88AB\u5408\u5E76\u7684\u7B14\u8BB0\u5DF2\u4FDD\u7559\u3002",
  "settings.folder.name": "\u65B0\u7B14\u8BB0\u7684\u6587\u4EF6\u5939",
  "settings.folder.desc": "\u7559\u7A7A\u5219\u5728\u88AB\u62C6\u5206\u7684\u7B14\u8BB0\u65C1\u8FB9\u521B\u5EFA\u3002\u5982\u679C\u6587\u4EF6\u5939\u4E0D\u5B58\u5728\u4F1A\u81EA\u52A8\u521B\u5EFA\u3002",
  "settings.folder.placeholder": "\u4E0E\u7B14\u8BB0\u76F8\u540C\u7684\u6587\u4EF6\u5939",
  "settings.leave.name": "\u6E90\u7B14\u8BB0\u4FDD\u7559\u4EC0\u4E48",
  "settings.leave.desc": "\u5728\u539F\u6765\u67D0\u4E00\u8282\u6240\u5728\u7684\u4F4D\u7F6E\uFF0C\u6E90\u7B14\u8BB0\u4F1A\u653E\u5165\u6307\u5411\u65B0\u7B14\u8BB0\u7684\u94FE\u63A5\u3001\u5D4C\u5165\uFF0C\u6216\u4EC0\u4E48\u90FD\u4E0D\u653E\u3002",
  "settings.leave.link": "\u94FE\u63A5",
  "settings.leave.embed": "\u5D4C\u5165",
  "settings.leave.nothing": "\u65E0",
  "settings.trash.name": "\u5408\u5E76\u540E\u5C06\u7B14\u8BB0\u79FB\u5230\u56DE\u6536\u7AD9",
  "settings.trash.desc": "\u547D\u4EE4\u201C\u5C06\u94FE\u63A5\u7684\u7B14\u8BB0\u5408\u5E76\u56DE\u6B64\u7B14\u8BB0\u201D\u53EF\u4EE5\u628A\u5DF2\u5408\u5E76\u7684\u7B14\u8BB0\u79FB\u5230\u56DE\u6536\u7AD9\u3002\u9ED8\u8BA4\u5173\u95ED\u3002"
};
var zh_default = zh;

// src/i18n.ts
var LOCALES = ["en", "zh", "ja", "ko", "es", "de", "fr", "pt-BR", "ru"];
var CATALOGS = { en: en_default, zh: zh_default, ja: ja_default, ko: ko_default, es: es_default, de: de_default, fr: fr_default, "pt-BR": pt_BR_default, ru: ru_default };
function resolveLocale(code) {
  var _a;
  const wanted = code == null ? void 0 : code.trim().toLowerCase();
  return (_a = LOCALES.find((l) => l.toLowerCase() === wanted)) != null ? _a : null;
}
var LANGUAGE_KEY = "language";
function detectLocale(getLanguage) {
  var _a;
  try {
    const code = getLanguage ? getLanguage() : typeof window === "undefined" ? null : window.localStorage.getItem(LANGUAGE_KEY);
    return (_a = resolveLocale(code)) != null ? _a : "en";
  } catch (e) {
    return "en";
  }
}
var current = detectLocale();
function format(text2, vars) {
  if (!vars)
    return text2;
  return text2.replace(/\{(\w+)\}/g, (whole, name) => name in vars ? String(vars[name]) : whole);
}
function t(key, ...args) {
  const vars = args[0];
  return format(CATALOGS[current][key] || en_default[key], vars);
}

// src/more-list.ts
var PICKS = [
  { id: "section-numbering", name: "Section Numbering", desc: "Number headings as an outline, links stay intact." },
  { id: "list-item-callouts", name: "List Item Callouts", desc: "Colour a list item as a callout." },
  { id: "folder-counts", name: "Folder Counts", desc: "Note counts on every folder in the explorer." }
];
var PRO_PAGE = null;

// src/more-link.ts
var ENGLISH = {
  heading: "More plugins by Siulved54",
  button: "View",
  pro: "Pro and templates",
  proDesc: "Optional paid extras, one-time payment. Everything in the free plugins stays free."
};
var TEXT = {
  en: ENGLISH,
  zh: { heading: "Siulved54 \u7684\u66F4\u591A\u63D2\u4EF6", button: "\u67E5\u770B", pro: "Pro \u4E0E\u6A21\u677F", proDesc: "\u53EF\u9009\u7684\u4ED8\u8D39\u6269\u5C55\uFF0C\u4E00\u6B21\u6027\u4ED8\u6B3E\u3002\u514D\u8D39\u63D2\u4EF6\u4E2D\u7684\u4E00\u5207\u4ECD\u7136\u514D\u8D39\u3002" },
  ja: { heading: "Siulved54 \u306E\u305D\u306E\u4ED6\u306E\u30D7\u30E9\u30B0\u30A4\u30F3", button: "\u8868\u793A", pro: "Pro \u3068\u30C6\u30F3\u30D7\u30EC\u30FC\u30C8", proDesc: "\u4EFB\u610F\u306E\u6709\u6599\u62E1\u5F35\u3001\u8CB7\u3044\u5207\u308A\u3002\u7121\u6599\u30D7\u30E9\u30B0\u30A4\u30F3\u306E\u6A5F\u80FD\u306F\u3059\u3079\u3066\u7121\u6599\u306E\u307E\u307E\u3067\u3059\u3002" },
  ko: { heading: "Siulved54\uC758 \uB2E4\uB978 \uD50C\uB7EC\uADF8\uC778", button: "\uBCF4\uAE30", pro: "Pro \uBC0F \uD15C\uD50C\uB9BF", proDesc: "\uC120\uD0DD\uD615 \uC720\uB8CC \uD655\uC7A5, \uD55C \uBC88 \uACB0\uC81C. \uBB34\uB8CC \uD50C\uB7EC\uADF8\uC778\uC758 \uAE30\uB2A5\uC740 \uBAA8\uB450 \uACC4\uC18D \uBB34\uB8CC\uC785\uB2C8\uB2E4." },
  es: { heading: "M\xE1s plugins de Siulved54", button: "Ver", pro: "Pro y plantillas", proDesc: "Extras de pago opcionales, pago \xFAnico. Todo lo de los plugins gratis sigue gratis." },
  de: { heading: "Weitere Plugins von Siulved54", button: "Ansehen", pro: "Pro und Vorlagen", proDesc: "Optionale kostenpflichtige Extras, einmalige Zahlung. Alles in den kostenlosen Plugins bleibt kostenlos." },
  fr: { heading: "Autres plugins de Siulved54", button: "Voir", pro: "Pro et mod\xE8les", proDesc: "Extras payants facultatifs, paiement unique. Tout ce qui est dans les plugins gratuits reste gratuit." },
  "pt-BR": { heading: "Mais plugins do Siulved54", button: "Ver", pro: "Pro e modelos", proDesc: "Extras pagos opcionais, pagamento \xFAnico. Tudo nos plugins gratuitos continua gratuito." },
  ru: { heading: "\u0414\u0440\u0443\u0433\u0438\u0435 \u043F\u043B\u0430\u0433\u0438\u043D\u044B Siulved54", button: "\u041E\u0442\u043A\u0440\u044B\u0442\u044C", pro: "Pro \u0438 \u0448\u0430\u0431\u043B\u043E\u043D\u044B", proDesc: "\u041D\u0435\u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u044B\u0435 \u043F\u043B\u0430\u0442\u043D\u044B\u0435 \u0434\u043E\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044F, \u0440\u0430\u0437\u043E\u0432\u0430\u044F \u043E\u043F\u043B\u0430\u0442\u0430. \u0412\u0441\u0451 \u0432 \u0431\u0435\u0441\u043F\u043B\u0430\u0442\u043D\u044B\u0445 \u043F\u043B\u0430\u0433\u0438\u043D\u0430\u0445 \u043E\u0441\u0442\u0430\u0451\u0442\u0441\u044F \u0431\u0435\u0441\u043F\u043B\u0430\u0442\u043D\u044B\u043C." }
};
function moreText(lang = defaultLang()) {
  var _a, _b, _c;
  return (_c = (_b = TEXT[lang]) != null ? _b : TEXT[(_a = lang.split("-")[0]) != null ? _a : ""]) != null ? _c : ENGLISH;
}
function defaultLang() {
  return typeof document !== "undefined" && document.documentElement.lang || "en";
}
function moreUrl(id) {
  return `obsidian://show-plugin?id=${encodeURIComponent(id)}`;
}
function proPage(page = PRO_PAGE) {
  return page && /^https:\/\/perezamadorluisenrique-gif\.github\.io\/pro\/(\?ref=more-[a-z0-9-]+)?$/.test(page) ? page : null;
}
function openPro() {
  const page = proPage();
  if (page)
    window.open(page);
}
function openMore(id) {
  if (PICKS.some((p) => p.id === id))
    window.open(moreUrl(id));
}
function renderMore(containerEl, make, lang) {
  if (!PICKS.length)
    return;
  const text2 = moreText(lang);
  make(containerEl).setName(text2.heading).setHeading();
  for (const pick of PICKS) {
    make(containerEl).setName(pick.name).setDesc(pick.desc).addButton((b) => b.setButtonText(text2.button).onClick(() => openMore(pick.id)));
  }
  if (proPage()) {
    make(containerEl).setName(text2.pro).setDesc(text2.proDesc).addButton((b) => b.setButtonText(text2.button).onClick(() => openPro()));
  }
}
function moreDefinitions(lang) {
  if (!PICKS.length)
    return [];
  const text2 = moreText(lang);
  return [
    {
      type: "group",
      heading: text2.heading,
      items: [
        ...PICKS.map((pick) => ({
          name: pick.name,
          desc: pick.desc,
          searchable: false,
          render: (setting) => {
            setting.addButton((b) => b.setButtonText(text2.button).onClick(() => openMore(pick.id)));
          }
        })),
        ...proPage() ? [
          {
            name: text2.pro,
            desc: text2.proDesc,
            searchable: false,
            render: (setting) => {
              setting.addButton((b) => b.setButtonText(text2.button).onClick(() => openPro()));
            }
          }
        ] : []
      ]
    }
  ];
}

// main.ts
var DEFAULT_SETTINGS = { folder: "", leave: "link", trashMerged: false };
var LevelPicker = class extends import_obsidian.FuzzySuggestModal {
  constructor(app, counts, choose) {
    super(app);
    this.counts = counts;
    this.choose = choose;
    this.setPlaceholder(t("picker.placeholder"));
  }
  getItems() {
    return [...this.counts.keys()];
  }
  getItemText(level) {
    var _a;
    const n = (_a = this.counts.get(level)) != null ? _a : 0;
    return t(n === 1 ? "picker.level.one" : "picker.level.other", { level, count: n });
  }
  onChooseItem(level) {
    this.choose(level);
  }
};
var SplitByHeadingPlugin = class extends import_obsidian.Plugin {
  constructor() {
    super(...arguments);
    this.settings = { ...DEFAULT_SETTINGS };
  }
  async onload() {
    this.settings = { ...DEFAULT_SETTINGS, ...await this.loadData() };
    this.addSettingTab(new SplitSettingTab(this.app, this));
    this.addCommand({
      id: "split-by-level",
      name: t("command.splitByLevel"),
      icon: "split",
      editorCallback: (editor, ctx) => this.pickLevel(editor, ctx)
    });
    this.addCommand({
      id: "split-here",
      name: t("command.splitHere"),
      icon: "scissors",
      editorCallback: (editor, ctx) => {
        const text2 = editor.getValue();
        const section = sectionAt(text2, editor.posToOffset(editor.getCursor()));
        if (!section) {
          new import_obsidian.Notice(t("notice.clickUnder"));
          return;
        }
        void this.split(editor, ctx, [section]);
      }
    });
    this.addCommand({
      id: "merge-back",
      name: t("command.mergeBack"),
      icon: "merge",
      editorCallback: (editor, ctx) => void this.mergeBack(editor, ctx)
    });
  }
  pickLevel(editor, ctx) {
    const counts = levelCounts(editor.getValue());
    if (counts.size === 0) {
      new import_obsidian.Notice(t("notice.noHeadings"));
      return;
    }
    const run = (level) => void this.split(editor, ctx, sectionsAtLevel(editor.getValue(), level));
    if (counts.size === 1)
      run([...counts.keys()][0]);
    else
      new LevelPicker(this.app, counts, run).open();
  }
  /** Creates one note per section, then replaces the sections in the source in one editor transaction. */
  async split(editor, ctx, sections) {
    var _a, _b;
    const source = ctx.file;
    if (!source || sections.length === 0)
      return;
    const original = editor.getValue();
    const vault = this.app.vault;
    const folder = this.settings.folder.trim() ? (0, import_obsidian.normalizePath)(this.settings.folder.trim()) : (_b = (_a = source.parent) == null ? void 0 : _a.path) != null ? _b : "/";
    const inRoot = folder === "/" || folder === "";
    const pathOf = (name) => (0, import_obsidian.normalizePath)(inRoot ? `${name}.md` : `${folder}/${name}.md`);
    const taken = new Set(vault.getAllLoadedFiles().map((f) => f.path.toLowerCase()));
    const names = noteNames(
      sections.map((s) => s.title),
      // Case-insensitive: on Windows and macOS "intro.md" collides with an existing "Intro.md".
      (name) => taken.has(pathOf(name).toLowerCase())
    );
    const created = [];
    try {
      if (!inRoot && !vault.getAbstractFileByPath(folder))
        await vault.createFolder(folder);
      for (let i = 0; i < sections.length; i++)
        created.push(await vault.create(pathOf(names[i]), noteContent(sections[i])));
    } catch (e) {
      await this.discard(created);
      new import_obsidian.Notice(t("notice.createFailed", { error: e instanceof Error ? e.message : String(e) }));
      return;
    }
    if (editor.getValue() !== original) {
      await this.discard(created);
      new import_obsidian.Notice(t("notice.changedSplit"));
      return;
    }
    const links = created.map((f) => this.app.fileManager.generateMarkdownLink(f, source.path));
    const changes = buildChanges(original, sections, links, this.settings.leave);
    editor.transaction({
      changes: changes.map((c) => ({ from: editor.offsetToPos(c.from), to: editor.offsetToPos(c.to), text: c.insert }))
    });
    new import_obsidian.Notice(t(created.length === 1 ? "notice.split.one" : "notice.split.other", { count: created.length }));
  }
  /** Replaces each line that is only a link or embed of a note with that note under a heading, in one editor transaction. */
  async mergeBack(editor, ctx) {
    const source = ctx.file;
    if (!source)
      return;
    const original = editor.getValue();
    const sel = editor.listSelections()[0];
    const a = editor.posToOffset(sel.anchor);
    const b = editor.posToOffset(sel.head);
    const lines = a === b ? findLinkLines(original) : findLinkLines(original, Math.min(a, b), Math.max(a, b));
    const used = [];
    const changes = [];
    for (const l of lines) {
      const file = this.app.metadataCache.getFirstLinkpathDest(l.target, source.path);
      if (!file || file.extension !== "md" || file.path === source.path)
        continue;
      const body = mergeBody(await this.app.vault.cachedRead(file));
      changes.push({ from: l.from, to: l.to, insert: mergedSection(l.level, file.basename, body) });
      used.push(file);
    }
    if (changes.length === 0) {
      new import_obsidian.Notice(t("notice.noLinkLines"));
      return;
    }
    if (editor.getValue() !== original) {
      new import_obsidian.Notice(t("notice.changedMerge"));
      return;
    }
    editor.transaction({
      changes: changes.map((c) => ({ from: editor.offsetToPos(c.from), to: editor.offsetToPos(c.to), text: c.insert }))
    });
    if (this.settings.trashMerged)
      await this.discard([...new Set(used)]);
    new import_obsidian.Notice(t(`notice.merged${this.settings.trashMerged ? "" : "Kept"}.${changes.length === 1 ? "one" : "other"}`, { count: changes.length }));
  }
  async discard(files) {
    for (const f of files) {
      try {
        await this.app.fileManager.trashFile(f);
      } catch (e) {
      }
    }
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
};
var text = () => ({
  folder: { name: t("settings.folder.name"), desc: t("settings.folder.desc") },
  leave: { name: t("settings.leave.name"), desc: t("settings.leave.desc") },
  trash: { name: t("settings.trash.name"), desc: t("settings.trash.desc") }
});
var leaveOptions = () => ({ link: t("settings.leave.link"), embed: t("settings.leave.embed"), nothing: t("settings.leave.nothing") });
var SplitSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  /** Obsidian 1.13+ draws and searches the tab from these; older versions call `display()`. */
  getSettingDefinitions() {
    return [
      { ...text().folder, control: { type: "text", key: "folder", defaultValue: DEFAULT_SETTINGS.folder, placeholder: t("settings.folder.placeholder") } },
      { ...text().leave, control: { type: "dropdown", key: "leave", defaultValue: DEFAULT_SETTINGS.leave, options: leaveOptions() } },
      { ...text().trash, control: { type: "toggle", key: "trashMerged", defaultValue: DEFAULT_SETTINGS.trashMerged } },
      ...moreDefinitions()
    ];
  }
  getControlValue(key) {
    return this.plugin.settings[key];
  }
  async setControlValue(key, value) {
    Object.assign(this.plugin.settings, { [key]: value });
    await this.plugin.saveSettings();
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    new import_obsidian.Setting(containerEl).setName(text().folder.name).setDesc(text().folder.desc).addText(
      (t2) => t2.setPlaceholder(t("settings.folder.placeholder")).setValue(this.plugin.settings.folder).onChange((v) => this.setControlValue("folder", v))
    );
    new import_obsidian.Setting(containerEl).setName(text().leave.name).setDesc(text().leave.desc).addDropdown(
      (d) => d.addOptions(leaveOptions()).setValue(this.plugin.settings.leave).onChange((v) => this.setControlValue("leave", v))
    );
    new import_obsidian.Setting(containerEl).setName(text().trash.name).setDesc(text().trash.desc).addToggle((t2) => t2.setValue(this.plugin.settings.trashMerged).onChange((v) => this.setControlValue("trashMerged", v)));
    renderMore(this.containerEl, (el) => new import_obsidian.Setting(el));
  }
};

/* nosourcemap */