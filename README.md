# UPTD Puskesmas Cipatujah — Internal Portal & Dispensasi Dashboard

An integrated **Single-Window Internal Service & Monitoring Portal** (*Satu Jendela Layanan & Pemantauan Internal*) for **UPTD Puskesmas Cipatujah, Tasikmalaya Regency Health Office**.  
Developed under the **MagangHub Kemnaker Batch 3** program (*Pranata Komputer*).

---

## Background & Purpose

Puskesmas staff frequently submit operational data across separate central/regional applications, leaving the local facility without a unified view for daily supervision and decision-making.

This application acts as a **single-window portal**—it does not replace existing upstream systems (such as Sadasbor or SIGAP), but provides:
1. A public **Landing Page** (`/`) for staff self-service access without login.
2. An **Offline-First Dispensasi Form** (`/dispensasi`) with client-side image compression and live submission status tracking.
3. A **Role-Based Executive Dashboard** (`/dashboard`) for the **Kepala Puskesmas** and **IT Administrator** to review dispensasi requests, track schedules on an Indonesian holiday-synced calendar, monitor SIGAP disaster reports, and view integrated field maps.

---

## Core Features

### 1. Public Landing Page (`/`)
- Displays active services (**Pengajuan Dispensasi**, **Pelaporan Bencana SIGAP**) and upcoming integrations (`e-KIR`, `SIMADU`, `Laporan Kinerja`, `Layanan Mandiri Lainnya`) routed to `/coming-soon`.
- Top-right quick access button (`Masuk` / `Buka Dashboard`) for authorized personnel.
- Legacy routes (`/layanan`, `/portal`) and unknown paths redirect cleanly to `/`.

### 2. Offline-First Dispensasi Workflow (`/dispensasi`)
- **No-Login Submission**: Staff submit shift, field-duty (*Tugas Lapangan*), or leave requests via a single link.
- **Offline Drafts & Auto-Sync**: Forms work offline using **IndexedDB (`idb`)** and automatically sync to Supabase once connectivity returns.
- **Client-Side Attachment Compression**: Compresses uploaded evidence images in the browser via HTML5 Canvas before uploading to Supabase Storage.
- **4 Official Statuses**:
  1. `Menunggu Persetujuan`
  2. `Sudah Diberikan di Sadasbor`
  3. `Ditolak` (requires a rejection reason)
  4. `Dibatalkan` (can be cancelled by the submitter)
- **Live Status Tracking & Cleanup**: Submitter devices track active submissions and automatically clear stale local records when deleted on the server or after the retention window expires.

### 3. Executive Dashboard (`/dashboard`)
- **Lightweight Auth Gate (`DashboardAuthGate`)**: Verifies Supabase Auth session and RBAC permissions (`profiles`, `user_roles`, `role_permissions`) before lazy-loading the heavy dashboard bundle.
- **Single-Sidebar Navigation**: Organized into `Utama` (`Ringkasan`), `Layanan Terintegrasi` (`Dispensasi`, `Bencana (SIGAP)`), `Laporan` (`Laporan Tren`, `Peta Terpadu`), and `Tautan Portal` (`Form Dispensasi`, `Portal SIGAP`).
- **Dispensasi Calendar & Indonesian Holidays (`DispensasiCalendar`)**:
  - Syncs Indonesian national holidays from public JSON APIs with `localStorage` caching.
  - Marks Sundays and national holidays in red, and displays color-coded dots per dispensasi type across date ranges.
  - Side-by-side 7:3 desktop layout showing the list of staff on dispensasi for the selected date.
- **Disaster Monitoring (SIGAP) & Integrated Map (`CipatujahMapView`)**:
  - Displays disaster reports synced via Supabase (`sigap-webhook` Edge Function) and interactive **Leaflet** maps across 15 Cipatujah villages with 1 km Haversine clustering.

---

## Tech Stack

### Production Dependencies
- **React 19** (`react`, `react-dom`) — Component-based UI with lazy route/component splitting.
- **TypeScript** (`typescript`) — Static type checking across features, sync layers, and configs.
- **React Router v7** (`react-router-dom`) — Client-side SPA routing.
- **Supabase JS** (`@supabase/supabase-js`) — PostgreSQL database, Auth + RBAC, Storage, and Edge Functions (`supabase/functions/sigap-webhook`).
- **IndexedDB (`idb`)** — Lightweight offline-first draft storage and sync queue.
- **Leaflet & React Leaflet** (`leaflet`, `react-leaflet`) — Interactive multi-layer map for Cipatujah villages, disaster clusters, and field points.
- **Tailwind CSS v4** (`@tailwindcss/vite`, `tailwindcss`) — Utility-first styling.
- **Lucide React** (`lucide-react`) — Consistent SVG icons.

### Development Tooling
- **Vite 8** (`vite`, `@vitejs/plugin-react`) — Fast dev server, HMR, and production bundling.
- **Oxlint** (`oxlint`) — Fast Rust-based linter.
- **PostCSS & Autoprefixer** (`postcss`, `autoprefixer`) — CSS processing.

---

## Project Build & Development Steps

### 1. Prerequisites
- **Node.js** (LTS recommended, e.g. v20+ or v22+)
- **npm**

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your Supabase credentials:
```bash
cp .env.example .env
```
```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-key>
```
*(In local development without `.env`, `DashboardAuthGate` allows dev-mode preview; in production builds, Supabase configuration is required.)*

### 4. Run the Development Server
```bash
npm run dev
```
To test on mobile devices over the same local network:
```bash
npm run dev -- --host
```

### 5. Typecheck & Lint
Run static type checking and linting before committing:
```bash
npx tsc -p tsconfig.app.json --noEmit
npm run lint
```

### 6. Build & Preview Production Bundle
```bash
npm run build
npm run preview
```
Production assets are generated in `dist/` with route-level code splitting (`PortalLayananPage`, `DashboardAuthGate`, `DashboardPage`, `DispensasiFormPage`, `CipatujahMapView`).

---

## License & Ownership

Developed for **UPTD Puskesmas Cipatujah, Tasikmalaya Regency** to support internal operational monitoring and public health service delivery.
