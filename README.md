# FindIt - Campus Lost and Found with Image Matching (Project A-14)

AI-powered campus lost & found web application built with **React (Vite)**, **Transformers.js (CLIP)**, **Node.js/Express**, **SQLite**, and **Socket.io** — 100% zero cost.

## Features (5 Core Modules)
1. **Post Lost or Found Item:** Separate flows for Lost Item Requests and Found Item Reports with photo upload & automatic browser-side image compression.
2. **Image & Text Embeddings (CLIP via Transformers.js):** Generates 512-dimensional CLIP embeddings directly inside the browser (cached locally for offline use, no paid API keys).
3. **Automatic Match Suggestions:** Computes cosine similarity between Lost and Found items and displays similarity percentage scores (`% Match`), plus real-time Socket.io alerts.
4. **Claim Verification Questions:** Finders set verification questions; claimants submit answers; finders approve/reject claims to resolve items.
5. **Admin Moderation Panel:** PIN-protected dashboard (default PIN `1234`) to view stats, mark items resolved, hide spam, or delete posts.

## Free Tools & Models Used
- **Frontend:** React 18, Vite, Tailwind CSS, Lucide Icons
- **AI Model:** `Xenova/clip-vit-base-patch32` via `@huggingface/transformers` (runs locally in browser, zero cost)
- **Backend:** Node.js, Express, Socket.io
- **Database:** SQLite (`sql.js`, persisted to `backend/findit.db`)

## How to Install & Run Locally

### 1. Start the Backend (`Node.js + Express + SQLite`)
```bash
cd backend
npm install
npm start
```
*(Runs on `http://localhost:5000`. Optional: copy `.env.example` to `.env` to customize `PORT` or `ADMIN_PIN`.)*

### 2. Start the Frontend (`React + Vite`)
Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```
*(Runs on `http://localhost:5173`)*
