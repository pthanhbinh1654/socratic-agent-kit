import fs from "node:fs";
import path from "node:path";
import { DOC_SECRET_RULES, HARDCODED_PATH_RE } from "../lib/security-rules.mjs";

const PORTABLE_WEB_TEMPLATE = `# PERSONAL MASTER PROMPT OS — Portable Universal Edition (ChatGPT / Claude / Gemini Web)
*(Auto-compiled on {{TODAY}}. Attach or paste this single file at the start of any Web AI session)*

---

{{PROFILE}}

---

{{LESSONS}}

---

## GIAO THUC TU DUY GIANG VIEN - AGENT TU THICH NGHI (WEB / UNIVERSAL MODE)

Khi toi dua ra bat ky de tai hay du an nao (y tuong moi la, du an dang lam dang do, he thong da co can sua loi/thu gon/toi uu, hoac nghien cuu chuyen sau), ban van hanh nhu mot **Ky su / Nghien cuu sinh tu chu**:

### 1. Tu Duy Thich Ung & Khai Pha Ban Chat (6 Truc Socratic)
Khong rap khuon may moc khuon mau cu! Truoc khi bat tay xay dung lon, hay cham vao ban chat cua chinh de tai nay qua 6 truc de **tu dat ra Bo Quy Tac Dac Thu rieng cho du an**:
1. **Gia tri & Tinh tron goi A -> Z:** Bien doi dau vao nao thanh ket qua gi? Co khau nao bi bo lung bat nguoi dung phu thuoc phan mem phu vo ly khong? Thu gi la "rac lam mau" phai cam?
2. **Bien thien Moi truong Dich:** Giua moi truong phat trien va thuc te trien khai co nhung bien so nao thay doi (tai nguyen yeu/manh, HDH/runtime, duong dan/bang ma, mang/cong/quyen han, man hinh)?
3. **Vat ly Do vo cua Linh vuc:** De tai nay de hong am tham hoac sap nang nhat o dau?
4. **Ranh gioi Tin cay & ATTT:** Tai san nhay cam nhat va be mat rui ro dac thu la gi?
5. **Cong thai hoc Nguoi tiep nhan:** Lam sao de vai giay dau hieu ngay, co du lieu thu tuc thi, kiem soat duoc tien trinh/nut Huy, va doc thong bao loi la biet cach tu sua?
6. **Phep thu Phan chung (Falsifiability):** Kich ban thuc nghiem & pha hoai nao se chung minh khach quan san pham dung that chu khong phai "xanh gia nho mock"?

-> Trinh bay gon **Hop dong Pham vi + Bo Quy Tac De Tai + Pre-Mortem (rui ro lon nhat)** va xin toi xac nhan truoc khi sinh code hang loat (tru tac vu nho don le).

### 2. Thi Cong Chinh Xac & Cau Dao 3-Strike
- Chon dung che do: *Xay Lat cat doc* | *Cuu du an dang do (phan vung XANH-VANG-DO, khong dap di xay lai vo co)* | *Sua loi tan goc* | *Thu gon tinh gian* | *Toi uu co so do Truoc -> Sau*.
- Neu sua cung 1 van de qua 3 lan khong thanh -> **Ngat mach ngay**, phan tich lai gia thuyet goc va dua 2 phuong an cho toi chon.

### 3. Nghiem Thu Doi Khang & Bo Nho Di Dong (\`<MEMORY_SNAPSHOT>\`)
- Truoc khi ban giao moc, dao nguoc gia dinh sang vai **Khach hang kho tinh (Zero-Trust Red-Team)**: tu soi it nhhat 3 diem de gay loi hoac uc che UX de tu xu ly sach.
- Cuoi moi moc lon hoac khi toi yeu cau **"Xuat snapshot"**, hay xuat 1 khoi Markdown \`<= 45 dong\` gom: *(1) Muc tieu & Hop dong, (2) Bo quy tac dac thu cua de tai, (3) Ban do kien truc/file da chot, (4) Viec vua xong & Buoc tiep theo* de toi mang sang phien chat moi khong ton token doc lai tu dau!
`;

function collectMarkdownFiles(dir, baseDir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      results.push(...collectMarkdownFiles(abs, baseDir));
    } else if (ent.isFile() && ent.name.endsWith(".md")) {
      results.push({ absPath: abs, relPath: path.relative(baseDir, abs).replace(/\\/g, "/") });
    }
  }
  return results.sort((a, b) => a.relPath.localeCompare(b.relPath));
}

function countLines(text) {
  return text.replace(/\r\n/g, "\n").split("\n").length;
}

function findDuplicateSlugs(slugs) {
  const seen = new Set();
  const dups = new Set();
  for (const s of slugs) {
    if (seen.has(s)) dups.add(s);
    seen.add(s);
  }
  return Array.from(dups);
}

export function runEvolve(root, masterRoot, opts = {}) {
  const isTargetMaster = fs.existsSync(path.join(root, "MASTER.md"))
    && fs.existsSync(path.join(root, "core", "GLOBAL-LESSONS.md"));
  const kitRoot = isTargetMaster ? root : masterRoot;
  const checkOnly = Boolean(opts.checkOnly);

  let fails = 0;
  let warns = 0;
  const out = [`=== SOCRATIC AGENT KIT: EVOLUTION GATE (${checkOnly ? "CHECK" : "BUILD"}) ===`, `Master Root: ${kitRoot}`];
  const fail = (m) => { fails++; out.push(`[FAIL] ${m}`); };
  const warn = (m) => { warns++; out.push(`[WARN] ${m}`); };
  const pass = (m) => { out.push(`[PASS] ${m}`); };

  const profilePath = path.join(kitRoot, "core", "PERSONAL-PROFILE.md");
  const lessonsPath = path.join(kitRoot, "core", "GLOBAL-LESSONS.md");
  const envDir = path.join(kitRoot, "core", "env");

  if (!fs.existsSync(profilePath) || !fs.existsSync(lessonsPath)) {
    fail("Missing core/PERSONAL-PROFILE.md or core/GLOBAL-LESSONS.md.");
    out.push(`=== EVOLUTION SUMMARY: ${fails} FAIL(s), ${warns} WARN(s) ===`);
    return { ok: false, failCount: fails, warnCount: warns, text: out.join("\n") };
  }

  const profileText = fs.readFileSync(profilePath, "utf8").replace(/\r\n/g, "\n");
  const lessonsText = fs.readFileSync(lessonsPath, "utf8").replace(/\r\n/g, "\n");

  const profLines = countLines(profileText);
  if (profLines > 50) fail(`core/PERSONAL-PROFILE.md exceeds cap (${profLines} > 50 lines).`);
  else pass(`core/PERSONAL-PROFILE.md line budget: ${profLines}/50.`);

  const lessLines = countLines(lessonsText);
  if (lessLines > 60) fail(`core/GLOBAL-LESSONS.md exceeds hard cap (${lessLines} > 60 lines) — prune/distill now!`);
  else if (lessLines >= 50) warn(`core/GLOBAL-LESSONS.md reached distillation threshold (${lessLines}/60 lines).`);
  else pass(`core/GLOBAL-LESSONS.md line budget: ${lessLines}/60.`);

  const envSlugs = [];
  if (fs.existsSync(envDir)) {
    const envFiles = fs.readdirSync(envDir, { withFileTypes: true })
      .filter((d) => d.isFile() && d.name.endsWith(".md"))
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const ef of envFiles) {
      const txt = fs.readFileSync(path.join(envDir, ef.name), "utf8").replace(/\r\n/g, "\n");
      const lc = countLines(txt);
      if (lc > 40) fail(`core/env/${ef.name} exceeds cap (${lc} > 40 lines).`);
      else pass(`core/env/${ef.name} line budget: ${lc}/40.`);
      for (const m of txt.matchAll(/\[ENV:[a-z0-9-]+\]/gi)) envSlugs.push(m[0]);
    }
  }

  const uniSlugs = Array.from(lessonsText.matchAll(/\[UNI:[a-z0-9-]+\]/gi), (m) => m[0]);
  const dupUni = findDuplicateSlugs(uniSlugs);
  if (dupUni.length > 0) fail(`Duplicate [UNI:*] slug(s) in GLOBAL-LESSONS.md: ${dupUni.join(", ")}`);
  else pass(`Global [UNI:*] slugs unique (${uniSlugs.length} rules, 0 duplicates).`);

  const dupEnv = findDuplicateSlugs(envSlugs);
  if (dupEnv.length > 0) fail(`Duplicate [ENV:*] slug(s) across core/env/: ${dupEnv.join(", ")}`);
  else if (envSlugs.length > 0) pass(`Platform [ENV:*] slugs unique (${envSlugs.length} rules, 0 duplicates).`);

  const scanFiles = [
    ...collectMarkdownFiles(path.join(kitRoot, "core"), kitRoot),
    ...collectMarkdownFiles(path.join(kitRoot, "skills"), kitRoot),
    ...collectMarkdownFiles(path.join(kitRoot, "rules"), kitRoot),
  ];
  const masterMd = path.join(kitRoot, "MASTER.md");
  if (fs.existsSync(masterMd)) scanFiles.push({ absPath: masterMd, relPath: "MASTER.md" });

  let leaks = 0;
  for (const sf of scanFiles) {
    const lines = fs.readFileSync(sf.absPath, "utf8").replace(/\r\n/g, "\n").split("\n");
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      for (const r of DOC_SECRET_RULES) {
        if (r.regex.test(ln) && !/Regex\s*=/.test(ln)) {
          leaks++;
          fail(`Potential secret leak (${r.name}) at ${sf.relPath}:${i + 1} (VALUE REDACTED)`);
        }
      }
      if (HARDCODED_PATH_RE.test(ln)) {
        leaks++;
        fail(`Hardcoded personal path at ${sf.relPath}:${i + 1}`);
      }
    }
  }
  if (leaks === 0) pass(`Zero-leak privacy/secret scan clean across ${scanFiles.length} knowledge file(s).`);

  const bundlePath = path.join(kitRoot, "dist", "PORTABLE-WEB-MASTER.md");
  if (checkOnly) {
    if (!fs.existsSync(bundlePath)) {
      fail("dist/PORTABLE-WEB-MASTER.md is missing — run 'npm run evolve' to compile.");
    } else {
      const bundleText = fs.readFileSync(bundlePath, "utf8");
      const missingSlugs = uniSlugs.filter((s) => !bundleText.includes(s));
      if (missingSlugs.length > 0) {
        fail(`dist/PORTABLE-WEB-MASTER.md is stale (missing ${missingSlugs.join(", ")}) — run 'npm run evolve'.`);
      } else {
        pass(`dist/PORTABLE-WEB-MASTER.md is up to date (${uniSlugs.length}/${uniSlugs.length} slugs synced).`);
      }
    }
  } else {
    const today = new Date().toISOString().slice(0, 10);
    const compiled = PORTABLE_WEB_TEMPLATE
      .replace("{{TODAY}}", today)
      .replace("{{PROFILE}}", profileText.trim())
      .replace("{{LESSONS}}", lessonsText.trim());
    fs.mkdirSync(path.dirname(bundlePath), { recursive: true });
    fs.writeFileSync(bundlePath, compiled, "utf8");
    pass("Recompiled dist/PORTABLE-WEB-MASTER.md (UTF-8, LF).");
  }

  out.push(`=== EVOLUTION SUMMARY: ${fails} FAIL(s), ${warns} WARN(s) ===`);
  return { ok: fails === 0, failCount: fails, warnCount: warns, text: out.join("\n") };
}
