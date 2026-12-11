import fs from "node:fs";
import { assertInsideRoot, isBinaryBuffer, resolveRoot } from "../lib/fs-safe.mjs";
import { extractOutline, findSymbolRange, formatOutlineResult } from "../lib/outliner.mjs";
import { DEFAULT_INLINE_MAX_BYTES, maybeSpill } from "../lib/output.mjs";

function readTextChecked(root, rawPath) {
  const { absPath, relPath } = assertInsideRoot(root, rawPath, { allowGit: false });
  if (!fs.existsSync(absPath)) {
    throw new Error(`File not found: ${relPath}`);
  }
  const st = fs.statSync(absPath);
  if (!st.isFile()) {
    throw new Error(`Not a file: ${relPath}`);
  }
  const buf = fs.readFileSync(absPath);
  if (isBinaryBuffer(buf)) {
    throw new Error(`Binary file skipped: ${relPath}`);
  }
  return { relPath, text: buf.toString("utf8").replace(/\r\n/g, "\n") };
}

function sliceLineRange(lines, startLine, endLine) {
  const s = Math.max(1, Math.min(lines.length, startLine));
  const e = Math.max(s, Math.min(lines.length, endLine));
  const out = [];
  for (let i = s - 1; i < e; i++) {
    out.push(`L${i + 1}: ${lines[i]}`);
  }
  return `[L${s}-L${e}]\n${out.join("\n")}`;
}

export async function handleQuickOutline(args, defaultCwd) {
  const root = resolveRoot(args.cwd || defaultCwd);
  const paths = Array.isArray(args.paths) ? args.paths : [];
  if (paths.length < 1 || paths.length > 40) {
    throw new Error("'paths' must contain 1 to 40 file paths.");
  }
  const mode = args.mode === "skeleton" ? "skeleton" : "outline";
  const maxChars = Math.min(Math.max(Number(args.maxChars) || DEFAULT_INLINE_MAX_BYTES, 1000), DEFAULT_INLINE_MAX_BYTES);

  const blocks = [];
  for (const p of paths) {
    try {
      const { relPath, text } = readTextChecked(root, p);
      const outline = extractOutline(relPath, text, { mode, maxSymbols: 80 });
      blocks.push(formatOutlineResult(relPath, outline));
    } catch (err) {
      blocks.push(`=== ${p} ===\n  [ERROR] ${err.message}`);
    }
  }

  return maybeSpill("quick_outline", blocks.join("\n\n"), maxChars, "head");
}

function parseLineRangeExpr(expr) {
  const raw = String(expr || "").trim();
  const lastColon = raw.lastIndexOf(":");
  if (lastColon <= 0) {
    throw new Error(`Invalid lineRanges spec '${raw}' (expected 'path:start-end,s2-e2').`);
  }
  const filePath = raw.slice(0, lastColon);
  const rangeList = raw.slice(lastColon + 1).split(",").map((seg) => {
    const m = /^(\d+)-(\d+)$/.exec(seg.trim());
    if (!m) throw new Error(`Invalid range '${seg}' in '${raw}'.`);
    return [Number(m[1]), Number(m[2])];
  });
  return { filePath, ranges: rangeList };
}

function parseSymbolExpr(expr) {
  const raw = String(expr || "").trim();
  const idx = raw.indexOf("::");
  if (idx <= 0) {
    throw new Error(`Invalid symbols spec '${raw}' (expected 'path::sym1,Cls.method').`);
  }
  const filePath = raw.slice(0, idx);
  const names = raw.slice(idx + 2).split(",").map((s) => s.trim()).filter(Boolean);
  if (names.length === 0) throw new Error(`No symbol names in '${raw}'.`);
  return { filePath, names };
}

export async function handleReadSlices(args, defaultCwd) {
  const root = resolveRoot(args.cwd || defaultCwd);
  const maxChars = Math.min(Math.max(Number(args.maxChars) || DEFAULT_INLINE_MAX_BYTES, 1000), DEFAULT_INLINE_MAX_BYTES);
  const blocks = [];

  if (Array.isArray(args.outlines)) {
    for (const p of args.outlines.slice(0, 40)) {
      try {
        const { relPath, text } = readTextChecked(root, p);
        blocks.push(formatOutlineResult(relPath, extractOutline(relPath, text, { mode: "outline", maxSymbols: 80 })));
      } catch (err) {
        blocks.push(`=== ${p} ===\n  [ERROR] ${err.message}`);
      }
    }
  }

  if (Array.isArray(args.symbols)) {
    for (const expr of args.symbols.slice(0, 30)) {
      try {
        const { filePath, names } = parseSymbolExpr(expr);
        const { relPath, text } = readTextChecked(root, filePath);
        const lines = text.split("\n");
        const parts = [`=== ${relPath} (symbols) ===`];
        for (const sym of names) {
          const found = findSymbolRange(relPath, text, sym);
          if (!found) {
            parts.push(`[missing symbol '${sym}']`);
          } else {
            parts.push(`# ${sym} (${found.signature})\n${sliceLineRange(lines, found.startLine, found.endLine)}`);
          }
        }
        blocks.push(parts.join("\n"));
      } catch (err) {
        blocks.push(`[ERROR] ${err.message}`);
      }
    }
  }

  if (Array.isArray(args.slices)) {
    for (const item of args.slices.slice(0, 30)) {
      try {
        const { relPath, text } = readTextChecked(root, item.path);
        const lines = text.split("\n");
        const parts = [`=== ${relPath} ===`];
        for (const [s, e] of item.ranges || []) {
          parts.push(sliceLineRange(lines, Number(s), Number(e)));
        }
        blocks.push(parts.join("\n"));
      } catch (err) {
        blocks.push(`[ERROR] ${item?.path || "?"}: ${err.message}`);
      }
    }
  }

  if (Array.isArray(args.lineRanges)) {
    for (const expr of args.lineRanges.slice(0, 30)) {
      try {
        const { filePath, ranges } = parseLineRangeExpr(expr);
        const { relPath, text } = readTextChecked(root, filePath);
        const lines = text.split("\n");
        const parts = [`=== ${relPath} ===`];
        for (const [s, e] of ranges) parts.push(sliceLineRange(lines, s, e));
        blocks.push(parts.join("\n"));
      } catch (err) {
        blocks.push(`[ERROR] ${err.message}`);
      }
    }
  }

  if (blocks.length === 0) {
    throw new Error("Provide at least one of: outlines, symbols, slices, or lineRanges.");
  }

  return maybeSpill("read_slices", blocks.join("\n\n"), maxChars, "head");
}
