const SUPPORTED_PROTOCOL_VERSIONS = new Set([
  "2025-11-25",
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
]);
const DEFAULT_PROTOCOL_VERSION = "2025-03-26";
export const MAX_FRAME_BYTES = 64 * 1024 * 1024;

export class McpStdioServer {
  constructor({ name, version }) {
    this.serverName = name;
    this.serverVersion = version;
    this.toolOrder = [];
    this.tools = new Map();
    this.inFlight = 0;
    this.stdinEnded = false;
  }

  registerTool(definition, handler) {
    if (!this.tools.has(definition.name)) {
      this.toolOrder.push(definition.name);
    }
    this.tools.set(definition.name, { definition, handler });
  }

  listDefinitions() {
    return this.toolOrder.map((name) => this.tools.get(name).definition);
  }

  async handleRequest(req) {
    const method = req?.method;
    const params = req?.params || {};

    if (method === "initialize") {
      const requested = typeof params.protocolVersion === "string" ? params.protocolVersion : "";
      const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.has(requested) ? requested : DEFAULT_PROTOCOL_VERSION;
      return {
        protocolVersion,
        capabilities: { tools: {} },
        serverInfo: { name: this.serverName, version: this.serverVersion },
      };
    }

    if (method === "ping") return {};

    if (method === "tools/list") {
      return { tools: this.listDefinitions() };
    }

    if (method === "tools/call") {
      const toolName = typeof params.name === "string" ? params.name : "";
      const entry = this.tools.get(toolName);
      if (!entry) {
        const err = new Error(`Unknown tool: ${toolName}`);
        err.code = -32602;
        throw err;
      }
      const args = (params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments))
        ? params.arguments
        : {};
      try {
        const res = await entry.handler(args);
        const text = typeof res === "string" ? res : String(res?.text ?? "");
        return {
          content: [{ type: "text", text }],
          isError: Boolean(typeof res === "object" && res?.isError),
        };
      } catch (err) {
        return {
          content: [{ type: "text", text: err?.message || String(err) }],
          isError: true,
        };
      }
    }

    const err = new Error(`Method not found: ${method}`);
    err.code = -32601;
    throw err;
  }

  start(input = process.stdin, output = process.stdout) {
    return new Promise((resolveDone) => {
      let buffer = Buffer.alloc(0);
      let discardingOversized = false;
      let resolved = false;

      const maybeFinish = () => {
        if (!resolved && this.stdinEnded && this.inFlight === 0) {
          resolved = true;
          resolveDone();
        }
      };

      const writeFrame = (obj, useContentLength) => {
        const json = JSON.stringify(obj);
        if (useContentLength) {
          const byteLen = Buffer.byteLength(json, "utf8");
          output.write(`Content-Length: ${byteLen}\r\n\r\n${json}`);
        } else {
          output.write(`${json}\n`);
        }
      };

      const dispatchJson = (rawJson, useContentLength) => {
        let req;
        try {
          req = JSON.parse(rawJson);
        } catch (_err) {
          writeFrame({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, useContentLength);
          return;
        }
        if (!req || typeof req !== "object" || typeof req.method !== "string") {
          if (req && req.id !== undefined) {
            writeFrame({ jsonrpc: "2.0", id: req.id ?? null, error: { code: -32600, message: "Invalid Request" } }, useContentLength);
          }
          return;
        }
        const isNotification = req.id === undefined || req.method.startsWith("notifications/");
        if (isNotification && req.id === undefined) {
          return;
        }

        this.inFlight++;
        this.handleRequest(req)
          .then((result) => {
            if (!isNotification) {
              writeFrame({ jsonrpc: "2.0", id: req.id, result }, useContentLength);
            }
          })
          .catch((err) => {
            if (!isNotification) {
              writeFrame(
                { jsonrpc: "2.0", id: req.id ?? null, error: { code: err.code || -32603, message: err.message || "Internal error" } },
                useContentLength,
              );
            }
          })
          .finally(() => {
            this.inFlight--;
            maybeFinish();
          });
      };

      const drain = () => {
        while (buffer.length > 0) {
          if (discardingOversized) {
            const nl = buffer.indexOf(0x0a);
            if (nl === -1) {
              buffer = Buffer.alloc(0);
              break;
            }
            discardingOversized = false;
            buffer = buffer.subarray(nl + 1);
            continue;
          }

          // Strip stray leading blank lines before checking frame type
          let lead = 0;
          while (lead < buffer.length && (buffer[lead] === 0x0a || buffer[lead] === 0x0d)) lead++;
          if (lead > 0) {
            buffer = buffer.subarray(lead);
            if (buffer.length === 0) break;
          }

          const headPeek = buffer.subarray(0, Math.min(buffer.length, 64)).toString("latin1").toLowerCase();
          if (headPeek.startsWith("content-length:") || headPeek.startsWith("content-type:")) {
            const headerScan = buffer.subarray(0, Math.min(buffer.length, 16384)).toString("latin1");
            const sepMatch = /\r?\n\r?\n/.exec(headerScan);
            if (!sepMatch) {
              if (buffer.length >= 16384) {
                writeFrame({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Header too large" } }, true);
                buffer = Buffer.alloc(0);
              }
              break;
            }
            const sepIdx = sepMatch.index;
            const sepLen = sepMatch[0].length;
            const headerText = headerScan.slice(0, sepIdx);
            const clMatch = /^content-length:[ \t]*(\d+)[ \t]*\r?$/im.exec(headerText);
            if (!clMatch) {
              writeFrame({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid Content-Length" } }, true);
              buffer = buffer.subarray(sepIdx + sepLen);
              continue;
            }
            const contentLength = Number(clMatch[1]);
            if (!Number.isSafeInteger(contentLength) || contentLength < 0 || contentLength > MAX_FRAME_BYTES) {
              writeFrame({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Content-Length out of bounds" } }, true);
              buffer = Buffer.alloc(0);
              break;
            }
            const bodyStart = sepIdx + sepLen;
            if (buffer.length < bodyStart + contentLength) break;
            const bodyText = buffer.subarray(bodyStart, bodyStart + contentLength).toString("utf8");
            buffer = buffer.subarray(bodyStart + contentLength);
            dispatchJson(bodyText, true);
            continue;
          }

          const nl = buffer.indexOf(0x0a);
          if (nl === -1) {
            if (buffer.length > MAX_FRAME_BYTES) {
              writeFrame({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Message exceeds max frame" } }, false);
              discardingOversized = true;
              buffer = Buffer.alloc(0);
            }
            break;
          }
          if (nl > MAX_FRAME_BYTES) {
            writeFrame({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Message exceeds max frame" } }, false);
            buffer = buffer.subarray(nl + 1);
            continue;
          }
          const line = buffer.subarray(0, nl).toString("utf8").trim();
          buffer = buffer.subarray(nl + 1);
          if (line.length > 0) dispatchJson(line, false);
        }
      };

      input.on("data", (chunk) => {
        const buf = typeof chunk === "string" ? Buffer.from(chunk, "utf8") : chunk;
        buffer = buffer.length === 0 ? buf : Buffer.concat([buffer, buf]);
        drain();
      });

      const onClosed = (flushTrailing) => {
        if (this.stdinEnded) return;
        const rem = flushTrailing && !discardingOversized ? buffer.toString("utf8").trim() : "";
        buffer = Buffer.alloc(0);
        this.stdinEnded = true;
        if (rem.length > 0 && !rem.toLowerCase().startsWith("content-length:")) {
          dispatchJson(rem, false);
        }
        maybeFinish();
      };

      input.on("end", () => onClosed(true));
      input.on("close", () => onClosed(false));
      input.on("error", () => onClosed(false));
    });
  }
}
