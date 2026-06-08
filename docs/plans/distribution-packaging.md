# Kế hoạch: đóng gói closed-source + license cho `ae-mcp` (After Effects)

> Handoff cho dev After Effects. Mục tiêu: làm cho `ae-mcp` y hệt những gì đã làm
> xong cho `premiere-pro-mcp` — ship **binary đóng** (giấu source/JSX khỏi đối thủ),
> **cài 1-click** cho máy khác (không cần Node), và **license gate** (chống xài lậu).
>
> **Tin tốt:** toàn bộ đã làm + verify cho Premiere. AE **chỉ cần COPY & ADAPT**. Repo
> tham chiếu (cùng máy): `/Users/tai.ddtran/premiere-pro-mcp/`. AE còn **đơn giản hơn**
> (không có Python sidecar → bỏ hẳn phần nặng nhất).
>
> **⚠️ Hiệu đính 2026-06-09 (sau review đối chiếu code thật):** "copy & adapt" đúng làm
> khung, nhưng có **~3 khâu phải nghĩ**, không bê nguyên: (1) **key tích hợp GIỮ `ae-mcp`**
> — KHÔNG đổi `after-effects` (sẽ gãy namespace `mcp__ae-mcp__` + mọi skill); (2) entry
> tách `index.ts`→`stdio-server.ts`; (3) `license.ts` mang namespace Premiere, phải đổi.
> Các chỗ đã sửa được đánh dấu ⚠️ bên dưới.

---

## 0. Bối cảnh kiến trúc (vì sao làm cách này)

`ae-mcp` = Node/TypeScript MCP server (`@modelcontextprotocol/sdk` + zod) điều khiển
After Effects qua **CEP extension + ExtendScript** (file-bridge local-disk), **giống hệt
`premiere-pro-mcp`**. Vì bridge là trao đổi file trên đĩa local + extension chạy trong
process AE → **MCP server bắt buộc chạy local** trên máy người dùng. Không deploy cloud
để điều khiển AE của ai được. → Cách phân phối = **ship binary đóng + CEP extension +
installer**, cloud chỉ lo license.

Khác biệt vs Premiere (AE đơn giản hơn):
- ❌ **KHÔNG có Python sidecar** → bỏ toàn bộ PyInstaller / ffmpeg / Intel-light.
- Thư mục CEP: `cep-extension/` (Premiere là `cep-plugin/`).
- bin: `ae-mcp` (Premiere là `premiere-pro-mcp`).
- ⚠️ **Key trong MCP client config: `"ae-mcp"` — GIỮ NGUYÊN, đừng đổi.** Server hiện đã
  đăng ký dưới key `ae-mcp` (bằng chứng: mọi tool đang chạy đều là `mcp__ae-mcp__*`).
  Đổi sang `"after-effects"` → tạo entry trùng + **gãy toàn bộ ~63 tham chiếu
  `mcp__ae-mcp__` trong repo + 8 chỗ ở 5 skill**. (Premiere dùng `"premiere-pro"` vì nó
  được đăng ký vậy từ đầu; quy ước là "key = đúng cái đã đăng ký", không phải tên đẹp.)
- ExtensionBundleId riêng (`com.aemcp.panel`) trong `cep-extension/CSXS/manifest.xml` — đã có sẵn, khỏi đổi.

---

## 1. Reference implementation — copy từ Premiere repo

Dev mở các file này trong `/Users/tai.ddtran/premiere-pro-mcp/` và adapt sang `ae-mcp`:

| File Premiere | Vai trò | Adapt cho AE |
|---|---|---|
| `scripts/build-binary.sh` | compile + ghép release/ + obfuscate | đổi tên bin, `cep-plugin`→`cep-extension`, **bỏ block sidecar** |
| `src/runtime-paths.ts` | `ASSET_ROOT` / `isCompiled` | copy nguyên (xem Step 2 — AE dùng ÍT hơn Premiere) |
| `src/version.ts` | inject version qua `--define` | ⚠️ **không bắt buộc** — AE KHÔNG đọc package.json runtime (đã verify); version hard-code `'1.0.0'` trong `stdio-server.ts` |
| `src/install-client.ts` | đăng ký MCP client (no-clobber merge) | ⚠️ đặt `SERVER_KEY = "ae-mcp"` (GIỮ — khớp namespace hiện có) |
| `src/index.ts` (block `--install`) | cài CEP + đăng ký client | ⚠️ AE entry tách 2 file — chặn argv TRƯỚC khi import server (xem Step 3) |
| `scripts/dist-install.command` / `.bat` | installer double-click | copy, đổi tên bin |
| `src/license.ts` | license gate (inert mặc định) | ⚠️ copy + **đổi namespace** `PPMCP_*`→`AEMCP_*`, `~/.premiere-mcp`→`~/.ae-mcp`, log prefix (xem Step 7) |
| `license-server/` | Cloudflare Worker license | **dùng chung** worker Premiere (xem Step 7) |

---

## 2. Các bước (theo thứ tự)

**Step 1 — Compile binary.** `bun build ./src/index.ts --compile --minify --outfile`.
Verify: chạy `--version` (⚠️ **cờ này CHƯA tồn tại** — phải thêm cùng khâu argv ở Step 3),
và bắn handshake stdio (`initialize` + `tools/list`) → đúng **141 tool**. (bun: 1.3.14.)

**Step 2 — `runtime-paths.ts` (⚠️ viết lại — AE gần như KHÔNG có gì để rewire).** Copy nguyên
`runtime-paths.ts`. NHƯNG khác Premiere: **AE không dùng `import.meta.url` để resolve asset ở
đâu cả**, nên KHÔNG có "rewire mọi chỗ" như câu chữ cũ. Cụ thể đã verify:
- `src/presets/` toàn file `.ts` → compiler **bundle thẳng vào binary**, không đọc đĩa.
- Catalog (`catalogQuery.ts`) đọc từ `/Volumes/Hi` qua `TGLT_CATALOG_PATH` = **dữ liệu người
  dùng**, không phải asset đóng gói. Brand-kit đọc từ `os.homedir()` + env. Tương tự.
- File-bridge (`file-communicator.ts`) dùng `os.homedir()/after-effects-mcp/ae-mcp-commands`.

→ `ASSET_ROOT`/`isCompiled` chỉ cần cho **2 việc**: (a) bước `--install` tìm `cep-extension/`
cạnh binary để copy; (b) tìm file `license.key`. **Hệ quả tốt: binary boot KHÔNG phụ thuộc
asset nào** → đỡ hơn Premiere.

**Step 3 — Version (OK) + entry-point (⚠️ cấu trúc AE khác Premiere, phải refactor).**
- *Version:* grep `src/` không thấy `createRequire`/`readFileSync(package.json)` → **boot-crash
  #1 KHÔNG dính** (recon đúng). Version hard-code `'1.0.0'`. `--define` chỉ optional.
- *Entry-point:* AE `src/index.ts` chỉ là **1 dòng** `import './stdio-server.js'`; `main()`
  nằm trong `stdio-server.ts` và **TỰ CHẠY ngay khi import** (dòng cuối `main().catch(...)`).
  Khác Premiere (gộp 1 file). Nên:
  - `await checkLicense()` → đặt **đầu `main()` trong `stdio-server.ts`** (KHÔNG phải index.ts).
  - Cờ `--install` / `--version` → phải **chặn `process.argv` trong `index.ts` TRƯỚC dòng
    `import`** (vì import = chạy server luôn), hoặc đổi `stdio-server.ts` thành `export main`
    + bỏ tự-chạy. → Đây là **refactor thật**, không phải "copy logic, đổi path".

**Step 4 — `build-binary.sh`.** Compile + copy `cep-extension/` + `scripts/` + installer
vào `release/AfterEffects-MCP-<os>-<arch>/`. Cross-compile qua `BUN_TARGET=bun-windows-x64` / etc.
**Bỏ toàn bộ block `SIDECAR_SRC`/sidecar** (AE không có). ⚠️ **Thêm `release/` vào `.gitignore`**
(HIỆN CHƯA CÓ — phải thêm 1 dòng).

**Step 5 — `--install` flow.** Thêm flag `--install [--client claude|cursor|windsurf]` (chặn
argv trong `index.ts`, xem Step 3):
1. Cài CEP: ⚠️ bản phân phối phải **COPY** `cep-extension/` vào Adobe CEP extensions dir
   (`scripts/install-cep.sh` hiện chỉ **symlink** — đúng cho dev, KHÔNG self-contained) +
   bật `PlayerDebugMode` (macOS: `defaults write com.adobe.CSXS.<n> PlayerDebugMode 1`;
   Windows: `reg add HKCU\Software\Adobe\CSXS.<n> /v PlayerDebugMode /t REG_SZ /d 1`) +
   `xattr -dr com.apple.quarantine` (gotcha #4).
2. Đăng ký binary vào MCP client config (`install-client.ts`, ⚠️ key **`"ae-mcp"`**,
   merge no-clobber + backup).

**Step 6 — Obfuscation (QUAN TRỌNG).** `--minify` KHÔNG giấu nội dung chuỗi → ExtendScript
`.jsx` của AE lộ nguyên qua `strings`. Đổi sang pipeline:
`bun build --target=bun` (bundle) → `bunx javascript-obfuscator@5.4.3` (string-array
base64) → `bun build --compile`. Options đã chốt ở Premiere:
```
--compact true --string-array true --string-array-encoding base64 --string-array-threshold 1
--split-strings true --split-strings-chunk-length 10 --identifier-names-generator hexadecimal
--control-flow-flattening false --dead-code-injection false --self-defending false --rename-globals false
```
Verify: `strings binary | grep -c 'app.project'` (hoặc chuỗi JSX đặc trưng của AE) → **0**.
(Ghi chú: `winston` trong package.json là **dep chết** — không import ở đâu trong `src/`, nên
không bị kéo vào bundle; có thể gỡ. Không có dep nào dùng `require` động → bun-compile gọn.)

**Step 7 — License (⚠️ viết lại — dùng chung worker NHƯNG không "copy nguyên").**
Worker live: `https://ppmcp-license.taiducdangtran.workers.dev` (Cloudflare, free $0, có `/admin`).
- ⚠️ Copy `src/license.ts` **rồi đổi namespace Premiere → AE**: `~/.premiere-mcp`→`~/.ae-mcp`,
  env `PPMCP_LICENSE_KEY`/`PPMCP_LICENSE_URL`→`AEMCP_*`, log prefix `[premiere-pro-mcp]`→`[ae-mcp]`.
  Nếu copy nguyên → key/cache của AE đè lẫn Premiere.
- Gọi `await checkLicense()` ở **đầu `main()` trong `stdio-server.ts`** (xem Step 3).
- Build bản bán: `LICENSE_URL=<worker> LICENSE_ENFORCE=1 bash scripts/build-binary.sh`.
- Mặc định INERT (không key + không enforce → 0 overhead) → bản nội bộ không bị phá.
- ⚠️ **Field `"product"` CHƯA được hỗ trợ.** Worker `/validate` hiện chỉ nhận `{key, machineId}`;
  client Premiere cũng không gửi `product`. → Hiện tại **1 key validate cho CẢ 2 sản phẩm**
  không phân biệt. Muốn quản lý theo sản phẩm như mong đợi phải: (a) **sửa worker** (thêm
  `product` vào record + check khi validate) **và** (b) client gửi `product:"ae"`. Worker nằm
  trong repo `premiere-pro-mcp/license-server/` → việc (a) làm bên repo Premiere. Nếu không cần
  tách sản phẩm → để nguyên, dùng chung key là được.

**Step 8 — Đóng gói.** Zip `release/AfterEffects-MCP-*` (macOS dùng `ditto -c -k`, Windows dùng `zip`)
+ file hướng dẫn cài (tham khảo `release/HUONG-DAN-CAI-DAT.txt` của Premiere).

**Step 9 — Smoke test máy thật.** Cài sạch → mở AE → bật CEP panel → client thấy server
`ae-mcp` (tool hiện dưới `mcp__ae-mcp__*`) → chạy 1 tool read-only.

---

## 3. Gotchas đã vấp ở Premiere — TRÁNH lặp lại

1. **version.ts `createRequire('../package.json')` → CRASH BOOT** trong binary (`import.meta.url`
   trỏ vào `/$bunfs/root`, không có package.json). Fix: inject version qua `--define
   __APP_VERSION__` + `typeof`-guard fallback. (bun KHÔNG inline createRequire.)
   → **AE không dính** (không đọc package.json runtime — xem Step 3).
2. **`import.meta.url` path → gãy trong binary.** Asset compiled phải resolve qua
   `ASSET_ROOT = dirname(process.execPath)`. → `runtime-paths.ts`.
   → **AE gần như không dính** (presets là `.ts` bundled; asset khác là user-data — xem Step 2).
3. **`--minify` không giấu chuỗi → JSX/ExtendScript lộ qua `strings`.** → bắt buộc obfuscate
   string-array (Step 6). Ở Premiere giảm 187→0.
4. **macOS Gatekeeper:** binary chưa ký bị chặn. Installer phải `xattr -dr
   com.apple.quarantine "$DIR"` cả thư mục; user lần đầu **chuột-phải → Open**.
5. **Windows SmartScreen:** "More info → Run anyway".
6. **bash 3.2 (macOS) expand mảng rỗng dưới `set -u`** → dùng `${arr[@]+"${arr[@]}"}`.
7. **Cross-compile:** bun build được cho cả windows/linux từ máy Mac → **không cần máy đích
   để build binary**. (Chỉ khi nào AE thêm Python sidecar mới cần PyInstaller trên đúng OS.)
8. **License client-side patch được** → chỉ chống xài lậu thông thường (80/20). `account_id`
   + `ADMIN_TOKEN` **không commit** (secret nằm trong Cloudflare).
9. **⚠️ (AE-riêng) Đổi key đăng ký = gãy mọi thứ.** Giữ `ae-mcp` (xem §0). Đây là cạm bẫy
   số 1 nếu bê nguyên câu chữ "after-effects" của bản nháp cũ.

---

## 4. Chi phí & ước lượng

- **Tiền:** $0 (license dùng chung Cloudflare free tier).
- **Công:** copy từ Premiere + không sidecar → ~**1–2 ngày**. Nhưng nhớ **3 khâu phải nghĩ**
  (key, entry-split, license namespace + worker product) — đừng coi là copy thuần.

## 5. Checklist nghiệm thu

- [ ] Binary boot + `tools/list` → đúng **141 tool**
- [ ] `strings binary | grep` chuỗi JSX đặc trưng → **0** (không lộ source)
- [ ] ⚠️ Key đăng ký = **`ae-mcp`** (tool hiện dưới `mcp__ae-mcp__*`, skill không gãy)
- [ ] `--install` cài CEP (COPY, không symlink) + đăng ký client OK, có backup config
- [ ] Bản `LICENSE_ENFORCE=1`: key đúng → chạy; key sai/không key → chặn
- [ ] Bản mặc định (không key): boot bình thường (gate inert)
- [ ] `.gitignore` đã có `release/`
- [ ] 3 gói zip + hướng dẫn cài
- [ ] Smoke test cài thật 1 vòng trên máy có After Effects

---

*Tham chiếu chi tiết từng phần: xem `docs/plans/distribution-packaging.md` của
`premiere-pro-mcp` (có progress log + mọi quyết định kỹ thuật).*
