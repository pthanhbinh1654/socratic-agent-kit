// Piecewise regexes prevent static scanners from self-flagging detector rules.
export const SECRET_RULES = [
  {
    name: "Private-Key-Header",
    docScan: true,
    regex: new RegExp("-----" + "BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----"),
  },
  {
    name: "AWS-Access-Key",
    docScan: true,
    regex: new RegExp("\\bAK" + "IA[0-9A-Z]{16}\\b"),
  },
  {
    name: "GitHub-Token",
    docScan: true,
    regex: new RegExp("\\b(?:gh" + "[pousr]_[A-Za-z0-9_]{25,}|github_" + "pat_[A-Za-z0-9_]{25,})\\b"),
  },
  {
    name: "AI-API-Key",
    docScan: true,
    regex: new RegExp("\\b(?:sk-(?:proj-|ant-)?" + "[A-Za-z0-9_-]{24,}|AI" + "za[0-9A-Za-z_-]{35})\\b"),
  },
  {
    name: "Stripe-Live-Key",
    docScan: true,
    regex: new RegExp("\\b(?:sk|rk)_" + "live_[0-9A-Za-z]{20,}\\b"),
  },
  {
    name: "Slack-Token",
    docScan: true,
    regex: new RegExp("\\bxo" + "x[baprs]-[0-9A-Za-z-]{18,}\\b"),
  },
  {
    name: "Discord-Webhook",
    docScan: true,
    regex: new RegExp("https://disc" + "ord(?:app)?\\.com/api/webhooks/\\d+/[A-Za-z0-9_-]{20,}"),
  },
  {
    name: "Credentialed-DB-URI",
    docScan: false,
    regex: new RegExp(
      "(?:post" + "gres(?:ql)?|my" + "sql|mongo" + "db(?:\\+srv)?|re" + "dis)://"
      + "[^:\\s/@]+:(?!(?:your_|changeme|example|placeholder|pass(?:word)?\\b|test|dummy|xxx|\\*+|<|\\$\\{))[^@\\s/]{6,}@",
      "i",
    ),
  },
  {
    name: "Hardcoded-Secret",
    docScan: false,
    regex: new RegExp(
      "(?:pass" + "word|passwd|api_key|apikey|secret_key|private_key|client_secret|access_token)"
      + "\\s*[:=]\\s*['\"](?!(?:your_|changeme|example|placeholder|test|dummy|xxx|\\*+|<|\\$\\{))[^'\"\\s]{10,}['\"]",
      "i",
    ),
  },
];

export const DOC_SECRET_RULES = SECRET_RULES.filter((r) => r.docScan);

export const HARDCODED_PATH_RE = new RegExp(
  "([a-z]:(?:\\\\\\\\|\\\\|/)Us" + "ers(?:\\\\\\\\|\\\\|/)(?!(?:Public|Default|Default User|All Users)(?:\\\\\\\\|\\\\|/))[a-z0-9_.\\- ]+(?:\\\\\\\\|\\\\|/)"
  + "|/Us" + "ers/(?!(?:Shared)/)[a-z0-9_.\\-]+/|/ho" + "me/[a-z0-9_.\\-]+/)",
  "i",
);

export const UNSAFE_EXEC_RE = new RegExp(
  "(\\be" + "val\\s*\\(|Invoke-Ex" + "pression\\b|\\biex\\s+\\$|she" + "ll\\s*=\\s*True|\\b0\\.0\\.0\\.0\\b)",
);

export const WIP_MARKER_RE = new RegExp("\\b(" + ["TO" + "DO", "FIX" + "ME", "HA" + "CK", "X" + "XX", "MOCK_" + "DATA"].join("|") + ")\\b");

export const SKIP_SECRET_SCAN_FILES = new Set([
  "scripts/agent-toolkit.ps1",
  "engine/lib/security-rules.mjs",
  "engine/tools/toolkit-gates.mjs",
]);
