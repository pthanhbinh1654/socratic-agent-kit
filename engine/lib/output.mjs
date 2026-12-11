import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const DEFAULT_INLINE_MAX_BYTES = 8800;
export const SPILL_MAX_FILE_BYTES = 2 * 1024 * 1024;
export const SPILL_MAX_FILES = 20;
export const SPILL_TTL_MS = 24 * 60 * 60 * 1000;
const SPILL_FILENAME_RE = /^spill-\d+-[a-z0-9_-]+-[0-9a-f]+\.txt$/;

// Standard ANSI CSI / OSC escape sequence matcher
// eslint-disable-next-line no-control-regex
const ANSI_REGEX = /\x1B(?:\[[0-?]*[ -/]*[@-~]|\][^\x07\x1B]*(?:\x07|\x1B\\)|[@-Z\\-_])/g;
// eslint-disable-next-line no-control-regex
const LINE_ERASE_CSI_RE = /\x1B\[(?:2K|0?K)/;
// eslint-disable-next-line no-control-regex
const LEADING_CLEAR_TO_EOL_RE = /^(?:\x1B\[(?:[0-9;]*m|[01]?G|\?[0-9;]*[hl]))*(?:\x1B\[0?K)+/;

export function stripAnsi(text) {
  return String(text ?? "").replace(ANSI_REGEX, "");
}

/**
 * Normalize terminal carriage-return progress overwrites and ANSI line-erase sequences
 * so cleared spinner frames never pollute tool output.
 */
export function normalizeTerminalOutput(raw) {
  const rawLines = String(raw ?? "").replace(/\r\n/g, "\n").split("\n");
  const normalized = [];

  for (const rawLine of rawLines) {
    if (rawLine.length === 0) {
      normalized.push("");
      continue;
    }
    const hadLineErase = LINE_ERASE_CSI_RE.test(rawLine);
    let working = rawLine;
    const lastFullErase = working.lastIndexOf("\x1B[2K");
    if (lastFullErase !== -1) {
      working = working.slice(lastFullErase + 4);
    }
    if (!working.includes("\r") && !hadLineErase) {
      normalized.push(stripAnsi(working));
      continue;
    }

    let currentFrame = "";
    const crFrames = working.split("\r");
    for (let i = 0; i < crFrames.length; i++) {
      let seg = crFrames[i];
      if (i > 0 && LEADING_CLEAR_TO_EOL_RE.test(seg)) {
        seg = seg.replace(LEADING_CLEAR_TO_EOL_RE, "");
        currentFrame = stripAnsi(seg);
        continue;
      }
      const cleanSeg = stripAnsi(seg);
      if (cleanSeg.length > 0) {
        currentFrame = cleanSeg;
      }
    }
    if (hadLineErase && currentFrame.length === 0) {
      continue;
    }
    normalized.push(currentFrame);
  }
  return normalized.join("\n").trimEnd();
}

function utf8ByteLengthOfCodePoint(cp) {
  if (cp <= 0x7f) return 1;
  if (cp <= 0x7ff) return 2;
  if (cp <= 0xffff) return 3;
  return 4;
}

/** Slice text from start without splitting UTF-8 codepoints or surrogate pairs. */
export function sliceUtf8Bytes(text, maxBytes) {
  const input = String(text ?? "");
  if (!Number.isFinite(maxBytes) || maxBytes <= 0) return "";
  const limit = Math.trunc(maxBytes);
  if (Buffer.byteLength(input, "utf8") <= limit) return input;

  let bytes = 0;
  let endIndex = 0;
  for (let i = 0; i < input.length; ) {
    const cp = input.codePointAt(i);
    const unitLen = cp > 0xffff ? 2 : 1;
    const chBytes = utf8ByteLengthOfCodePoint(cp);
    if (bytes + chBytes > limit) break;
    bytes += chBytes;
    i += unitLen;
    endIndex = i;
  }
  return input.slice(0, endIndex);
}

/** Slice text from tail without splitting UTF-8 codepoints or surrogate pairs. */
export function sliceUtf8BytesTail(text, maxBytes) {
  const input = String(text ?? "");
  if (!Number.isFinite(maxBytes) || maxBytes <= 0) return "";
  const limit = Math.trunc(maxBytes);
  if (Buffer.byteLength(input, "utf8") <= limit) return input;

  let bytes = 0;
  let startIndex = input.length;
  for (let i = input.length; i > 0; ) {
    let unitLen = 1;
    let cp = input.charCodeAt(i - 1);
    if (cp >= 0xdc00 && cp <= 0xdfff && i >= 2) {
      const hi = input.charCodeAt(i - 2);
      if (hi >= 0xd800 && hi <= 0xdbff) {
        unitLen = 2;
        cp = (hi - 0xd800) * 0x400 + (cp - 0xdc00) + 0x10000;
      }
    }
    const chBytes = utf8ByteLengthOfCodePoint(cp);
    if (bytes + chBytes > limit) break;
    bytes += chBytes;
    i -= unitLen;
    startIndex = i;
  }
  return input.slice(startIndex);
}

function snapHeadToNewline(slice) {
  const idx = slice.lastIndexOf("\n");
  if (idx > slice.length * 0.5) {
    return slice.slice(0, idx);
  }
  return slice;
}

function snapTailToNewline(slice) {
  const idx = slice.indexOf("\n");
  if (idx !== -1 && idx < slice.length * 0.4) {
    return slice.slice(idx + 1);
  }
  return slice;
}

/**
 * Truncate text strictly within maxBytes UTF-8 using "head" or "head-tail" folding.
 * Head-tail preserves ~35% head and ~60% tail so failing assertions/stack traces survive.
 */
export function foldOutput(text, maxBytes = DEFAULT_INLINE_MAX_BYTES, mode = "head-tail") {
  const input = String(text ?? "");
  const limit = Math.max(160, Math.trunc(maxBytes));
  const originalBytes = Buffer.byteLength(input, "utf8");
  if (originalBytes <= limit) {
    return { text: input, truncated: false, originalBytes, omittedBytes: 0 };
  }

  if (mode === "head") {
    const reserve = 64;
    const headBudget = Math.max(40, limit - reserve);
    const head = snapHeadToNewline(sliceUtf8Bytes(input, headBudget));
    const omitted = originalBytes - Buffer.byteLength(head, "utf8");
    const marker = `\n... [${omitted} bytes truncated]`;
    const combined = sliceUtf8Bytes(head + marker, limit);
    return { text: combined, truncated: true, originalBytes, omittedBytes: omitted };
  }

  const reserve = 96;
  const usable = Math.max(60, limit - reserve);
  const headBudget = Math.max(24, Math.floor(usable * 0.35));
  const tailBudget = Math.max(24, usable - headBudget);

  const head = snapHeadToNewline(sliceUtf8Bytes(input, headBudget));
  const tail = snapTailToNewline(sliceUtf8BytesTail(input, tailBudget));
  const keptBytes = Buffer.byteLength(head, "utf8") + Buffer.byteLength(tail, "utf8");
  const omittedBytes = Math.max(0, originalBytes - keptBytes);
  const totalLines = input.split("\n").length;
  const keptLines = head.split("\n").length + tail.split("\n").length;
  const omittedLines = Math.max(0, totalLines - keptLines);

  const marker = `\n... [${omittedBytes} bytes / ~${omittedLines} lines omitted] ...\n`;
  let combined = `${head}${marker}${tail}`;
  if (Buffer.byteLength(combined, "utf8") > limit) {
    const excess = Buffer.byteLength(combined, "utf8") - limit;
    const trimmedTail = snapTailToNewline(sliceUtf8BytesTail(tail, Math.max(0, Buffer.byteLength(tail, "utf8") - excess - 16)));
    combined = sliceUtf8Bytes(`${head}${marker}${trimmedTail}`, limit);
  }
  return { text: combined, truncated: true, originalBytes, omittedBytes };
}

export function getSpillDir() {
  return path.join(os.tmpdir(), "socratic-kit-spills");
}

function rotateSpillFiles(dir) {
  try {
    const now = Date.now();
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    const spills = [];
    for (const ent of entries) {
      if (!ent.isFile() || !SPILL_FILENAME_RE.test(ent.name)) continue;
      const full = path.join(dir, ent.name);
      try {
        const st = fs.statSync(full);
        if (now - st.mtimeMs > SPILL_TTL_MS) {
          fs.unlinkSync(full);
        } else {
          spills.push({ full, mtimeMs: st.mtimeMs });
        }
      } catch (err) {
        if (process.env.SOCRATIC_DEBUG) console.error(err.message);
      }
    }
    if (spills.length >= SPILL_MAX_FILES) {
      spills.sort((a, b) => a.mtimeMs - b.mtimeMs);
      const toRemove = spills.length - SPILL_MAX_FILES + 1;
      for (let i = 0; i < toRemove; i++) {
        try {
          fs.unlinkSync(spills[i].full);
        } catch (err) {
          if (process.env.SOCRATIC_DEBUG) console.error(err.message);
        }
      }
    }
  } catch (err) {
    if (process.env.SOCRATIC_DEBUG) console.error(err.message);
  }
}

/**
 * If fullText exceeds maxBytes, write full output to a rotating spill file
 * and return inline folded output with a footer pointer, strictly <= maxBytes.
 */
export function maybeSpill(toolName, fullText, maxBytes = DEFAULT_INLINE_MAX_BYTES, mode = "head-tail") {
  const input = String(fullText ?? "");
  const limit = Math.max(200, Math.trunc(maxBytes));
  if (Buffer.byteLength(input, "utf8") <= limit) {
    return input;
  }

  if (process.env.SOCRATIC_DISABLE_SPILL === "1") {
    return foldOutput(input, limit, mode).text;
  }

  let spillPath = "";
  try {
    const dir = getSpillDir();
    fs.mkdirSync(dir, { recursive: true });
    rotateSpillFiles(dir);
    const safeTool = String(toolName || "tool").toLowerCase().replace(/[^a-z0-9_-]/g, "_").slice(0, 24);
    const hex = crypto.randomBytes(4).toString("hex");
    const filename = `spill-${Date.now()}-${safeTool}-${hex}.txt`;
    spillPath = path.join(dir, filename);
    const body = sliceUtf8Bytes(input, SPILL_MAX_FILE_BYTES);
    fs.writeFileSync(spillPath, body, "utf8");
  } catch (_err) {
    return foldOutput(input, limit, mode).text;
  }

  const footer = `\n[Full output saved: ${spillPath} — inspect via read_file(StartLine, EndLine)]`;
  const footerBytes = Buffer.byteLength(footer, "utf8");
  const bodyBudget = Math.max(120, limit - footerBytes);
  const folded = foldOutput(input, bodyBudget, mode);
  const result = folded.text + footer;
  if (Buffer.byteLength(result, "utf8") <= limit) {
    return result;
  }
  return sliceUtf8Bytes(folded.text, Math.max(40, limit - footerBytes)) + footer;
}
