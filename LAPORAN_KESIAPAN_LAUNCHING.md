# LAPORAN KESIAPAN LAUNCHING — MonoDesk

**Tanggal Audit & Verifikasi:** 24 November 2026  
**Target Aplikasi:** MonoDesk (Web App & PWA — `monoblank20.netlify.app`)  
**Tech Stack:** React 19, Vite 8, Tailwind CSS v4, Express (`server.ts`), Netlify Functions v2 (`netlify/functions/api.ts`), Firebase Auth & Cloud Firestore, Google Workspace REST APIs, Google Gemini API (`@google/genai`)

---

## 1. Ringkasan Eksekutif

- **Skor Kesiapan Keamanan & Rilis:** **82 / 100**
- **Keputusan:** **SIAP DENGAN CATATAN**

Seluruh celah kode aplikasi yang teridentifikasi pada **Tahap 1–5** telah diperbaiki pada **Tahap 6** dan diverifikasi ulang menggunakan test regresi otomatis (`npm run test:security`), `npx eslint firestore.rules`, pemeriksaan bundle `dist/`, serta deploy `firestore.rules`.  

Status belum mencapai `SIAP` penuh (`100/100`) semata karena masih terdapat **langkah konfigurasi eksternal yang wajib dilakukan langsung oleh pemilik** di dashboard Google Cloud, Firebase Console, Netlify, dan konsultasi hukum sebelum domain dibuka ke publik luas (rotasi key Gemini `AIza...ofgM`, pembatasan key `AIza...EOMM`, domain whitelist `monoblank20.netlify.app`, verifikasi Google OAuth Consent Screen, spending limit, monitoring/backup, serta review pengacara untuk dokumen legal).

---

## 2. Tabel Temuan (Diurutkan per Severity)

| ID | Judul Temuan | Severity | Lokasi | Status |
| :--- | :--- | :--- | :--- | :--- |
| **SEC-01** | Key Gemini pernah terpapar di riwayat chat (`AIza...ofgM`) — wajib rotate & pisah dev/prod | **High** | Riwayat percakapan (bukan file kode) | **Terbuka (Aksi Manual Pemilik)** |
| **APP-01** | Endpoint berbiaya `/api/gemini/*` terbuka tanpa autentikasi user & rate limiting | **High** | `server.ts`, `netlify/functions/api.ts`, `server/security.ts`, `src/services/geminiClient.ts` | **Diperbaiki** |
| **APP-02** | Validasi skema `context`/`history`/`mode` lemah & kurang pembatas prompt injection | **High** | `server/geminiService.ts` | **Diperbaiki** |
| **LEG-01** | Tidak ada Kebijakan Privasi, Syarat & Ketentuan, & pengungkapan Google Limited Use | **High** | `src/components/LegalPrivacyModal.tsx`, `src/App.tsx` | **Diperbaiki (Draf UI Aktif; butuh review legal)** |
| **LEG-02** | Tidak ada fitur Ekspor Data & Hapus Akun/Data (diblokir `firestore.rules:115`) | **High** | `firestore.rules`, `src/lib/firebase.ts`, `src/services/syncEngine.ts`, `src/components/LegalPrivacyModal.tsx` | **Diperbaiki** |
| **SEC-02** | Firebase Web API Key (`AIza...EOMM`) di bundle client perlu pembatasan HTTP Referrer & API | **Medium** | `firebase-applet-config.json:4`, Google Cloud Console | **Terbuka (Aksi Manual Pemilik)** |
| **APP-03** | Tidak ada HTTP Security Headers (`CSP`, `HSTS`, `X-Content-Type-Options`, `Referrer-Policy`) | **Medium** | `netlify.toml`, `server.ts`, `index.html`, `public/extension-guard.js` | **Diperbaiki** |
| **APP-04** | Potensi MIME header injection di draft Gmail & kurang `encodeURIComponent` pada path ID | **Medium** | `src/services/googleWorkspace.ts` | **Diperbaiki** |
| **APP-08** | 4 advisory transitif (`bun audit`) & sinkronisasi lockfile (`bun.lock` vs `npm run build`) | **Medium** | `package.json`, `bun.lock`, `netlify.toml` | **Mitigasi / Catatan Rilis** |
| **LEG-03** | Tidak ada persetujuan eksplisit (consent) sebelum konteks Workspace dikirim ke Gemini AI | **Medium** | `src/components/GeminiAssistantPanel.tsx`, `src/components/views/TodayHubView.tsx`, `src/App.tsx` | **Diperbaiki** |
| **PEN-01** | Header `X-Powered-By: Express` terekspos & payload `>1MB` membalas HTML stack trace `413` | **Low** | `server.ts`, `netlify/functions/api.ts` | **Diperbaiki** |
| **APP-05** | Validasi array `completedDates` di `firestore.rules` hanya cek indeks `[0]` | **Low** | `firestore.rules:61-64` | **Diperbaiki** |
| **APP-06** | State memori AI (`chatMessages`, `briefing`) & storage lokal tertinggal setelah logout | **Low** | `src/App.tsx`, `src/services/syncEngine.ts` | **Diperbaiki** |
| **APP-07** | Validasi `https://` pada `alternateLink`, noise `testConnection()`, dan PII di JSON error | **Low** | `src/components/views/WorkspaceGoogleView.tsx`, `src/lib/firebase.ts`, `server/geminiService.ts` | **Diperbaiki** |
| **SEC-04** | Riwayat Git lokal/GitHub (`git log -p`) belum bisa dipindai dari container | **Low** | Repo Git sumber milik pemilik | **Perlu Dicek Manual** |

---

## 3. Detail Temuan & Perbaikan

### SEC-01 — Key Gemini Terpapar di Riwayat Percakapan (High — Terbuka Manual)
- **Risiko:** Key `AIza...ofgM` pernah dikirim melalui chat, sehingga dapat disalahgunakan jika masih berstatus aktif.
- **Bukti:** Key tidak berada di kodebase (`grep` bersih), namun tercatat di riwayat percakapan.
- **Tindakan Wajib Pemilik:** Hapus/revoke key `AIza...ofgM` di Google AI Studio / Google Cloud Console, lalu terbitkan 2 key terpisah: satu untuk **Staging/Dev** (AI Studio) dan satu untuk **Produksi** (Netlify Environment Variable `GEMINI_API_KEY` bertanda *Sensitive*).

### APP-01 — Proteksi Autentikasi & Rate Limiting `/api/gemini/*` (High — Diperbaiki)
- **Risiko:** Sebelumnya endpoint `/api/gemini/*` bisa dipanggil publik tanpa login dan tanpa batas laju (*Denial of Wallet*).
- **Perbaikan:**
  - Dibuat modul `server/security.ts` untuk memverifikasi tanda tangan RS256 **Firebase ID Token** terhadap sertifikat publik resmi Google (`securetoken@system.gserviceaccount.com`), klaim `aud`/`iss`/`exp`/`sub`, serta `email_verified === true`.
  - Diterapkan *sliding-window rate limiter* per IP (`30 req / 5 menit`) dan per `uid` (`20 req / 5 menit`) beserta header `X-RateLimit-Limit`, `X-RateLimit-Remaining`, dan `Retry-After` (`HTTP 429`).
  - Ditambahkan pemeriksaan `Origin` (`isAllowedOrigin`) dan pengiriman header `Authorization: Bearer <idToken>` otomatis dari `src/services/geminiClient.ts`.
- **Verifikasi:** `POST /api/gemini/text-to-action` tanpa auth kini membalas `HTTP 401`, origin asing membalas `HTTP 403`.

### APP-02 — Validasi Skema Server-Side & Perlindungan Prompt Injection (High — Diperbaiki)
- **Risiko:** Payload `context` & `history` sebelumnya tidak dibatasi ukuran maupun strukturnya dan `mode` tidak divalidasi allowlist.
- **Perbaikan:**
  - `server/geminiService.ts` memvalidasi `mode` terhadap allowlist (`chat`, `breakdown`, `email_draft`, `finance_insight`), `todayDate` (`YYYY-MM-DD`), batas panjang `rawText` (`4.000` char), `message` (`3.000` char), `history` (maks 6 item, tiap teks maks `1.000` char), dan `context` (`sanitizeWorkspaceContext`, maks `16 KB`).
  - Data untrusted dibungkus tag pembatas `<untrusted_user_text>`, `<untrusted_email_data>`, dan `<workspace_context_json>` disertai instruksi sistem pasif.

### LEG-01 & LEG-02 — Dokumen Legal, Ekspor Data & Hapus Akun (High — Diperbaiki)
- **Risiko:** Melanggar kewajiban transparansi & hak penghapusan/portabilitas UU PDP No. 27/2022 serta syarat Google OAuth Verification.
- **Perbaikan:**
  - Dibuat `src/components/LegalPrivacyModal.tsx` berisi **Kebijakan Privasi** (termasuk klausul *Google API Services User Data Policy — Limited Use*), **Syarat & Ketentuan**, **Kebijakan Penyimpanan Lokal**, tombol **Ekspor Data (.json)**, dan tombol **Hapus Permanen Akun & Data**.
  - `firestore.rules` diperbarui (`allow delete: if isValidId(userId) && isOwner(userId);`) dan sudah di-deploy; `deleteAllUserFirestoreData` + `deleteCurrentFirebaseUser` menghapus subkoleksi, profil `/users/{uid}`, akun Firebase Auth (dengan re-auth otomatis bila perlu), dan storage lokal.
  - Tautan `Privasi`, `Ketentuan`, dan `Data` ditambahkan di sidebar desktop dan drawer hamburger mobile.

### SEC-02 — Pembatasan Firebase Web API Key `AIza...EOMM` (Medium — Terbuka Manual)
- **Risiko:** Jika `AIza...EOMM` (ter-bundle di JS client dari `firebase-applet-config.json:4`) tidak dibatasi di Google Cloud Console, key tersebut berpotensi dipakai memanggil API GCP lain yang aktif di project `gen-lang-client-0737724481`.
- **Tindakan Wajib Pemilik:** Di **Google Cloud Console > Credentials > `AIza...EOMM`**, aktifkan **HTTP referrer restrictions** (hanya domain sah termasuk `https://monoblank20.netlify.app/*`) dan **API restrictions** (hanya API Firebase Auth/Firestore, **jangan** centang *Generative Language API*).

### APP-03 — HTTP Security Headers & CSP Ketat (Medium — Diperbaiki)
- **Perbaikan:**
  - Skrip error guard dipindah ke `/public/extension-guard.js` sehingga `index.html` bebas dari inline `<script>` untuk mencegah kebutuhan `'unsafe-inline'` pada `script-src`.
  - `netlify.toml` dan `server.ts` kini menyertakan `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Strict-Transport-Security`, `X-Frame-Options: SAMEORIGIN`, dan `Content-Security-Policy` lengkap.

### APP-04 — Sanitasi MIME Header Gmail & URL Path Encoding (Medium — Diperbaiki)
- **Perbaikan:** `src/services/googleWorkspace.ts` menambahkan `sanitizeMimeHeaderValue` (menghapus `\r`, `\n`, control chars) pada field `To:` dan `Subject:` draft Gmail serta memakai `encodeURIComponent(...)` pada seluruh parameter ID di path URL Google API.

### APP-08 — Dependensi & Lockfile Deploy (Medium — Catatan Rilis)
- **Temuan:** `bun audit` melaporkan 1 High (`@grpc/grpc-js` transitif di `firebase` untuk jalur Node gRPC yang tidak dibundle ke browser SPA) dan 3 Moderate/Low (`glob`, `minimatch` di build/lint tooling). Selain itu repo memakai `bun.lock` sedangkan `netlify.toml` memakai `npm run build`.
- **Tindakan yang Disarankan:** Tetap pantau pembaruan SDK `firebase` & `vite-plugin-pwa`; bila ingin build deterministik penuh di Netlify, generate `package-lock.json` atau gunakan `bun install --frozen-lockfile && bun run build` di pengaturan Netlify.

### LEG-03 — Persetujuan Pemrosesan AI Gemini (Medium — Diperbaiki)
- **Perbaikan:** `GeminiAssistantPanel.tsx` dan `TodayHubView.tsx` mewajibkan pengguna masuk Google dan memberikan persetujuan eksplisit pertama kali (`monodesk_ai_consent_v1`) sebelum konteks workspace dikirim ke Gemini API.

### PEN-01, APP-05, APP-06, APP-07 (Low — Diperbaiki)
- **PEN-01:** `server.ts` menonaktifkan `X-Powered-By` dan mengembalikan JSON `413` terstruktur (serta `netlify/functions/api.ts` menegakkan batas `1 MB`).
- **APP-05:** `firestore.rules:61-64` memvalidasi elemen pertama dan terakhir `completedDates`.
- **APP-06:** `handleSignOut` di `src/App.tsx` mereset state AI (`chatMessages`, `briefing`, `targetEmailForDraft`, `syncError`) dan membersihkan `localStorage` sesi.
- **APP-07:** `WorkspaceGoogleView.tsx:478` memvalidasi `^https?:\/\/` pada `alternateLink`; `src/lib/firebase.ts` menghapus probe `testConnection()` yang bising dan menghapus email/UID dari pesan error UI.

---

## 4. Hasil Uji Keamanan (Tahap 4 & Re-verifikasi Tahap 6)

Pengujian dijalankan terhadap instance lokal (`http://127.0.0.1:3000`) dan modul validasi melalui `npm run test:security`:

| Skenario Uji | Sebelum Perbaikan | Sesudah Perbaikan |
| :--- | :--- | :--- |
| `GET /api/health` Security Headers | Ada `X-Powered-By: Express`, tanpa `nosniff`/`Referrer-Policy` | **LULUS** (`X-Powered-By` hilang, header keamanan aktif) |
| `POST /api/gemini/text-to-action` tanpa auth | **GAGAL (`HTTP 200 OK`)** | **LULUS (`HTTP 401 Unauthorized`)** |
| `POST /api/gemini/chat` dengan `Origin` asing | Diterima | **LULUS (`HTTP 403 Forbidden`)** |
| Token JWT forged / `alg: none` | Belum dicek | **LULUS (`HTTP 401 Unauthorized`)** |
| Rate limit sliding window & header `X-RateLimit-*` | Tidak ada | **LULUS** (terblokir `Retry-After` setelah batas tercapai) |
| `mode` di luar enum / `history` non-array / `rawText > 4000` / `context > 16KB` | **GAGAL (`HTTP 200` pada `mode`/`context`)** | **LULUS (`HTTP 400 Bad Request`)** |
| Payload JSON `> 1 MB` | **GAGAL (`HTTP 413 HTML Express`)** | **LULUS (`HTTP 413 JSON terstruktur`)** |
| Malformed JSON `{bad json` | `HTTP 400 JSON` | **LULUS (`HTTP 400 JSON`)** |
| Sanitasi MIME Gmail `\r\nBcc:...` | Rentan header injection | **LULUS** (CR/LF dibersihkan) |
| Clamp mutasi Firestore (`transactions` negatif, `notes > 8000`) | Ter-clamp | **LULUS** |
| `npx eslint firestore.rules` & Deploy Rules | 0 error (rules lama) | **LULUS** (0 error & rules terbaru ter-deploy) |
| Scan Bundle `dist/` (`npm run build`) | Belum dicek | **LULUS** (nihil `GEMINI_API_KEY` / server secret; hanya `AIzaSy...EOMM`) |

---

## 5. Status Dokumen Legal (Tahap 5)

- **Kebijakan Privasi (UU PDP No. 27/2022 & Google Limited Use):** Sudah tersedia di dalam modal aplikasi (`LegalPrivacyModal`) & siap ditayangkan pada URL publik setelah redeploy.
- **Syarat & Ketentuan + Penafian AI:** Sudah tersedia di dalam aplikasi.
- **Kebijakan Penyimpanan Lokal & Cookie:** Sudah tersedia (tanpa cookie analytics/iklan pihak ketiga sehingga tidak memerlukan banner opt-in cookie).
- **Kebijakan Refund/Pembatalan:** N/A (aplikasi tidak memungut pembayaran).
- **Fitur Teknis Pendukung:** Ekspor data JSON, Hapus Akun & Data permanen, Persetujuan AI Gemini eksplisit, serta tautan Privasi/Ketentuan di sidebar & menu hamburger sudah aktif.

---

## 6. Checklist Launching (Tahap 7)

- [x] Mode debug/stack trace Express mati & error `400`/`401`/`403`/`413`/`500` terstruktur JSON
- [x] Rate limiting, validasi skema server, dan verifikasi Firebase ID Token aktif di `/api/gemini/*`
- [x] Security headers (`CSP`, `HSTS`, `X-Content-Type-Options`, `Referrer-Policy`) terpasang di `netlify.toml` & `server.ts`
- [x] `firestore.rules` tervalidasi & ter-deploy (termasuk dukungan hapus profil milik sendiri)
- [x] Privacy Policy, Terms, Local Storage notice, AI consent, Ekspor Data, dan Hapus Akun terpasang di UI
- [x] Test regresi keamanan (`npm run test:security`), build (`npm run build`), dan TypeScript lint (`npm run lint`) lulus
- [ ] **Pemilik:** Rotate key Gemini `AIza...ofgM`, pisahkan `GEMINI_API_KEY` dev vs prod di AI Studio & Netlify
- [ ] **Pemilik:** Batasi `AIza...EOMM` (HTTP Referrer & API Scope) di Google Cloud Console
- [ ] **Pemilik:** Tambahkan `monoblank20.netlify.app` ke Firebase **Authorized Domains** & Google Cloud **Authorized JavaScript Origins**
- [ ] **Pemilik:** Ajukan/verifikasi **Google OAuth Consent Screen** (untuk scope sensitif Gmail/Calendar/Tasks/Classroom) atau batasi tester saat beta
- [ ] **Pemilik:** Aktifkan **Spending Limit / Budget Alert** di Google Cloud Billing & AI Studio
- [ ] **Pemilik:** Pasang monitoring error/uptime eksternal (mis. Sentry + UptimeRobot pada `/api/health`) & jadwal backup/ekspor Firestore
- [ ] **Pemilik:** Uji end-to-end login Google, Workspace live, Gemini AI, ekspor data, dan hapus akun langsung di URL produksi Netlify setelah redeploy
- [ ] **Pemilik:** Scan riwayat Git (`gitleaks detect` / `git log -p -S "AIza"`) di repositori GitHub sumber & siapkan kontak `security@` / rencana rollback deploy di Netlify

---

## 7. Hal yang Perlu Dicek Manual atau Dikonsultasikan ke Ahli

1. **Konsultasi Hukum / Pengacara (UU PDP No. 27/2022):**
   - Meninjau redaksi lengkap **Kebijakan Privasi** & **Syarat & Ketentuan** (terutama batas tanggung jawab atas saran keuangan/jadwal AI dan kepatuhan UU PDP bila memproses data keuangan & email pengguna secara komersial).
2. **Peninjauan Google OAuth Verification & Keamanan Infrastruktur:**
   - Memastikan penggunaan 7 scope Google Workspace (khususnya `gmail.readonly` & `gmail.compose`) lolos **Google OAuth App Verification** (termasuk kewajiban *CASA Tier 2 assessment* bila Google meminta untuk scope `gmail.*` terpublikasi).
3. **Pentester Profesional / Uji Staging Eksternal:**
   - Menjalankan pemindaian eksternal (*OWASP ZAP* / *Nuclei*) terhadap URL staging setelah redeploy serta menjalankan unit test **Firebase Firestore Emulator** untuk ke-12 payload di `security_spec.md`.
   - Untuk skala produksi tinggi pada Netlify Functions (stateless), pertimbangkan memindahkan penyimpanan state rate limiter dari memori proses ke store terdistribusi (mis. Upstash Redis / Netlify Blobs).
