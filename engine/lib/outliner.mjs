import path from "node:path";

const FORMAT_MAP = new Map([
  [".ts", "ts"], [".tsx", "ts"], [".mts", "ts"], [".cts", "ts"],
  [".js", "js"], [".jsx", "js"], [".mjs", "js"], [".cjs", "js"],
  [".py", "py"], [".pyw", "py"],
  [".go", "go"],
  [".rs", "rs"],
  [".c", "c"], [".h", "c"], [".cpp", "cpp"], [".hpp", "cpp"], [".cc", "cpp"],
  [".java", "java"], [".kt", "kt"], [".kts", "kt"], [".cs", "cs"],
  [".php", "php"], [".swift", "swift"], [".dart", "dart"],
  [".ps1", "ps"], [".psm1", "ps"],
  [".html", "html"], [".htm", "html"], [".vue", "sfc"], [".svelte", "sfc"],
  [".css", "css"], [".scss", "css"], [".less", "css"],
  [".sql", "sql"],
  [".sh", "sh"], [".bash", "sh"], [".zsh", "sh"],
  [".md", "md"], [".mdx", "md"],
  [".json", "json"], [".jsonc", "json"],
  [".yaml", "yaml"], [".yml", "yaml"],
]);

export function detectFormat(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return FORMAT_MAP.get(ext) || "generic";
}

function findBraceEnd(lines, startIdx) {
  let depth = 0;
  let opened = false;
  const maxScan = Math.min(lines.length, startIdx + 400);
  for (let i = startIdx; i < maxScan; i++) {
    const ln = lines[i];
    let inSingle = false;
    let inDouble = false;
    let inTick = false;
    for (let j = 0; j < ln.length; j++) {
      const ch = ln[j];
      const prev = j > 0 ? ln[j - 1] : "";
      if (ch === "'" && !inDouble && !inTick && prev !== "\\") inSingle = !inSingle;
      else if (ch === '"' && !inSingle && !inTick && prev !== "\\") inDouble = !inDouble;
      else if (ch === "`" && !inSingle && !inDouble && prev !== "\\") inTick = !inTick;
      if (inSingle || inDouble || inTick) continue;
      if (ch === "/" && ln[j + 1] === "/") break;
      if (ch === "{") {
        depth++;
        opened = true;
      } else if (ch === "}") {
        depth--;
        if (opened && depth <= 0) return i + 1;
      }
    }
    if (i === startIdx && !opened && ln.trimEnd().endsWith(";")) {
      return i + 1;
    }
  }
  return startIdx + 1;
}

function findIndentEnd(lines, startIdx) {
  const baseMatch = /^(\s*)/.exec(lines[startIdx] || "");
  const baseIndent = baseMatch ? baseMatch[1].length : 0;
  let lastContent = startIdx + 1;
  const maxScan = Math.min(lines.length, startIdx + 300);
  for (let i = startIdx + 1; i < maxScan; i++) {
    const ln = lines[i];
    if (ln.trim() === "" || ln.trim().startsWith("#")) continue;
    const ind = /^(\s*)/.exec(ln)[1].length;
    if (ind <= baseIndent) break;
    lastContent = i + 1;
  }
  return lastContent;
}

function findParenEnd(lines, startIdx) {
  let depth = 0;
  let opened = false;
  const maxScan = Math.min(lines.length, startIdx + 200);
  for (let i = startIdx; i < maxScan; i++) {
    const ln = lines[i];
    let inSingle = false;
    for (let j = 0; j < ln.length; j++) {
      const ch = ln[j];
      if (ch === "'" && ln[j - 1] !== "\\") inSingle = !inSingle;
      if (inSingle) continue;
      if (ch === "-" && ln[j + 1] === "-") break;
      if (ch === "(") { depth++; opened = true; }
      else if (ch === ")") { depth--; if (opened && depth <= 0) return i + 1; }
    }
  }
  return startIdx + 1;
}

function cleanSig(line) {
  return line.trim().replace(/\s+/g, " ").replace(/\{$/, "").trim().slice(0, 110);
}

function pushSym(list, maxSymbols, item) {
  if (list.length < maxSymbols) list.push(item);
}

function scanScriptLines(lines, fmt, maxSymbols, startOffset = 0, limitEnd = lines.length) {
  const syms = [];
  const braceEnd = (idx) => findBraceEnd(lines, idx);

  for (let i = startOffset; i < limitEnd && syms.length < maxSymbols; i++) {
    const ln = lines[i];
    const trimmed = ln.trim();
    if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("#") || trimmed.startsWith("/*") || trimmed.startsWith("*")) {
      continue;
    }

    if (fmt === "ts" || fmt === "js") {
      let m = /^(?:export\s+(?:default\s+)?)?(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(class|interface|type|enum|function)\s+([A-Za-z_$][A-Za-z0-9_$]*)/.exec(trimmed);
      if (m) {
        pushSym(syms, maxSymbols, { line: i + 1, endLine: braceEnd(i), kind: m[1], name: m[2], signature: cleanSig(ln) });
        continue;
      }
      m = /^(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)(?:\s*:\s*[^=]+)?\s*=\s*(?:async\s+)?(?:<[^>]+>\s*)?(?:\([^)]*\)(?:\s*:\s*[^=]+)?|[A-Za-z_$][A-Za-z0-9_$]*)\s*=>/.exec(trimmed);
      if (m) {
        pushSym(syms, maxSymbols, { line: i + 1, endLine: braceEnd(i), kind: "fn", name: m[1], signature: cleanSig(ln) });
        continue;
      }
      if (/^\s{2,8}(?:public|private|protected|static|async|get|set|\*)*\s*([A-Za-z_$][A-Za-z0-9_$]*)\s*\([^)]*\)\s*(?::[^{]+)?\{/.test(ln)) {
        const cm = /^\s*(?:public|private|protected|static|async|get|set|\*|\s)*([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/.exec(ln);
        if (cm && !["if", "for", "while", "switch", "catch"].includes(cm[1])) {
          pushSym(syms, maxSymbols, { line: i + 1, endLine: braceEnd(i), kind: "method", name: cm[1], signature: cleanSig(ln) });
        }
      }
    } else if (fmt === "py") {
      const m = /^(\s*)(?:async\s+)?(class|def)\s+([A-Za-z_][A-Za-z0-9_]*)/.exec(ln);
      if (m) {
        pushSym(syms, maxSymbols, { line: i + 1, endLine: findIndentEnd(lines, i), kind: m[2], name: m[3], signature: cleanSig(ln) });
      }
    } else if (fmt === "go") {
      const m = /^func\s+(?:\([^)]+\)\s*)?([A-Za-z_][A-Za-z0-9_]*)/.exec(trimmed)
        || /^type\s+([A-Za-z_][A-Za-z0-9_]*)\s+(struct|interface)/.exec(trimmed);
      if (m) {
        const kind = m[2] || "func";
        pushSym(syms, maxSymbols, { line: i + 1, endLine: braceEnd(i), kind, name: m[1], signature: cleanSig(ln) });
      }
    } else if (fmt === "rs") {
      const m = /^(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?(?:unsafe\s+)?(fn|struct|enum|trait|impl|mod)\s+([A-Za-z_][A-Za-z0-9_:<>]*)/.exec(trimmed);
      if (m) {
        pushSym(syms, maxSymbols, { line: i + 1, endLine: braceEnd(i), kind: m[1], name: m[2], signature: cleanSig(ln) });
      }
    } else if (fmt === "ps") {
      const m = /^(?:function|filter|class)\s+([A-Za-z_][A-Za-z0-9_.-]*)/i.exec(trimmed);
      if (m) {
        pushSym(syms, maxSymbols, { line: i + 1, endLine: braceEnd(i), kind: "function", name: m[1], signature: cleanSig(ln) });
      }
    } else if (["c", "cpp", "java", "kt", "cs", "php", "swift", "dart"].includes(fmt)) {
      const m = /^(?:public|private|protected|internal|static|final|abstract|override|virtual|async|suspend|fun|func|class|interface|struct|enum|record|trait|function)\b[^{;]*\b([A-Za-z_][A-Za-z0-9_]*)\s*(?:\(|$|\{|:)/.exec(trimmed);
      if (m && !["if", "for", "while", "switch", "catch", "return"].includes(m[1])) {
        const kindMatch = /\b(class|interface|struct|enum|trait|record)\b/.exec(trimmed);
        const kind = kindMatch ? kindMatch[1] : "fn";
        pushSym(syms, maxSymbols, { line: i + 1, endLine: braceEnd(i), kind, name: m[1], signature: cleanSig(ln) });
      }
    } else if (fmt === "sh") {
      const m = /^(?:function\s+)?([A-Za-z_][A-Za-z0-9_-]*)\s*\(\)\s*\{/.exec(trimmed)
        || /^function\s+([A-Za-z_][A-Za-z0-9_-]*)/.exec(trimmed);
      if (m) {
        pushSym(syms, maxSymbols, { line: i + 1, endLine: braceEnd(i), kind: "fn", name: m[1], signature: cleanSig(ln) });
      }
    } else if (fmt === "sql") {
      const m = /^(?:CREATE\s+(?:OR\s+REPLACE\s+)?(?:TEMP(?:ORARY)?\s+)?(?:MATERIALIZED\s+)?(TABLE|VIEW|FUNCTION|PROCEDURE|TRIGGER|INDEX)\s+(?:IF\s+NOT\s+EXISTS\s+)?|ALTER\s+(TABLE)\s+)([A-Za-z0-9_."`]+)/i.exec(trimmed);
      if (m) {
        const kind = (m[1] || m[2]).toLowerCase();
        pushSym(syms, maxSymbols, { line: i + 1, endLine: i + 1, kind, name: m[3], signature: cleanSig(ln) });
      } else {
        const cte = /^(?:WITH\s+(?:RECURSIVE\s+)?|,\s*)([A-Za-z_][A-Za-z0-9_]*)\s+AS\s*\(/i.exec(trimmed);
        if (cte) {
          pushSym(syms, maxSymbols, { line: i + 1, endLine: findParenEnd(lines, i), kind: "cte", name: cte[1], signature: cleanSig(ln) });
        }
      }
    } else if (fmt === "css") {
      const m = /^(@media[^{]+|@keyframes\s+[A-Za-z0-9_-]+|[.#]?[A-Za-z0-9_.,:\s>*+-]+)\s*\{$/.exec(trimmed);
      if (m) {
        pushSym(syms, maxSymbols, { line: i + 1, endLine: braceEnd(i), kind: "rule", name: m[1].trim().slice(0, 50), signature: cleanSig(ln) });
      }
    }
  }
  return syms;
}

/** Extract compact multi-language structural outline with 1-based line ranges. */
export function extractOutline(filePath, content, { mode = "outline", maxSymbols = 80 } = {}) {
  const lines = String(content ?? "").replace(/\r\n/g, "\n").split("\n");
  const fmt = detectFormat(filePath);
  const syms = [];

  if (fmt === "md") {
    for (let i = 0; i < lines.length && syms.length < maxSymbols; i++) {
      const m = /^(#{1,4})\s+(.+)$/.exec(lines[i]);
      if (m) {
        pushSym(syms, maxSymbols, { line: i + 1, endLine: i + 1, kind: `h${m[1].length}`, name: m[2].trim(), signature: lines[i].trim().slice(0, 100) });
      }
    }
  } else if (fmt === "json") {
    try {
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const keys = Object.keys(parsed);
        for (const k of keys) {
          if (syms.length >= maxSymbols) break;
          const idx = lines.findIndex((l) => l.includes(`"${k}"`));
          const lineNo = idx >= 0 ? idx + 1 : 1;
          pushSym(syms, maxSymbols, { line: lineNo, endLine: lineNo, kind: "key", name: k, signature: `"${k}": ${Array.isArray(parsed[k]) ? `[${parsed[k].length}]` : typeof parsed[k]}` });
        }
      }
    } catch (_err) {
      for (let i = 0; i < lines.length && syms.length < maxSymbols; i++) {
        const m = /^\s{1,4}"([^"]+)"\s*:/.exec(lines[i]);
        if (m) pushSym(syms, maxSymbols, { line: i + 1, endLine: i + 1, kind: "key", name: m[1], signature: cleanSig(lines[i]) });
      }
    }
  } else if (fmt === "yaml") {
    for (let i = 0; i < lines.length && syms.length < maxSymbols; i++) {
      const m = /^([A-Za-z0-9_.-]+)\s*:/.exec(lines[i]);
      if (m) pushSym(syms, maxSymbols, { line: i + 1, endLine: findIndentEnd(lines, i), kind: "key", name: m[1], signature: cleanSig(lines[i]) });
    }
  } else if (fmt === "html" || fmt === "sfc") {
    for (let i = 0; i < lines.length && syms.length < maxSymbols; i++) {
      const trimmed = lines[i].trim();
      const tagM = /^<(template|script|style|section|main|header|footer|form)\b([^>]*)>/i.exec(trimmed);
      if (tagM) {
        pushSym(syms, maxSymbols, { line: i + 1, endLine: i + 1, kind: "tag", name: tagM[1], signature: cleanSig(trimmed) });
        if (tagM[1].toLowerCase() === "script") {
          let endScript = lines.length;
          for (let k = i + 1; k < lines.length; k++) {
            if (/<\/script>/i.test(lines[k])) { endScript = k; break; }
          }
          const inner = scanScriptLines(lines, "ts", maxSymbols - syms.length, i + 1, endScript);
          syms.push(...inner);
        }
      }
    }
  } else if (fmt !== "generic") {
    syms.push(...scanScriptLines(lines, fmt, maxSymbols));
  }

  return { lines: lines.length, format: fmt, mode, symbols: syms };
}

export function formatOutlineResult(relPath, outline) {
  const header = `=== ${relPath} (${outline.lines}L, ${outline.format}) ===`;
  if (outline.symbols.length === 0) {
    return `${header}\n  (no symbols extracted)`;
  }
  const rows = outline.symbols.map((s) => {
    const range = s.endLine && s.endLine > s.line ? `L${s.line}-${s.endLine}` : `L${s.line}`;
    if (outline.mode === "skeleton") {
      return `  ${range}: ${s.signature}`;
    }
    return `  ${range} [${s.kind}] ${s.signature}`;
  });
  return `${header}\n${rows.join("\n")}`;
}

/** Find 1-based [startLine, endLine] for a named symbol (supports "Class.method" or "name"). */
export function findSymbolRange(filePath, content, symbolName) {
  const target = String(symbolName || "").trim();
  if (!target) return null;
  const sep = target.includes("::") ? "::" : target.includes(".") ? "." : "";
  const parts = sep ? target.split(sep).filter(Boolean) : [target];
  const leaf = parts[parts.length - 1];
  const outline = extractOutline(filePath, content, { mode: "outline", maxSymbols: 250 });

  let match = outline.symbols.find((s) => s.name === target);
  if (!match && parts.length >= 2) {
    const parentName = parts[parts.length - 2];
    const parents = outline.symbols.filter((s) => s.name === parentName && (s.endLine || s.line) > s.line);
    for (const p of parents) {
      const scoped = outline.symbols.find((s) => s.name === leaf && s.line > p.line && s.line <= p.endLine);
      if (scoped) { match = scoped; break; }
    }
  }
  if (!match) match = outline.symbols.find((s) => s.name === leaf);
  if (!match) return null;
  return { startLine: match.line, endLine: match.endLine || match.line, signature: match.signature };
}
