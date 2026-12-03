# Quick Note — Personal Organizer

Quick Note is a full-stack personal organizer built with **React**, **Express**, and **SQLite (`node:sqlite`)**. It stores notes, tasks, calendar events, and reminders permanently in a SQLite database via REST APIs.

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite
- **Backend**: Node.js 22+, Express 4
- **Database**: SQLite (`node:sqlite` with WAL mode & persistent storage)

---

## Running Locally

### Prerequisites
- **Node.js 22 or newer** (required for built-in `node:sqlite` and native TypeScript type stripping)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment (Optional)
```bash
cp .env.example .env
```
By default, SQLite stores data in `./data/quicknote.db` and the app runs on port `3000`.

### 3. Start Development Server (Frontend + Backend together)
```bash
npm run dev
```
Open `http://localhost:3000`.

### 4. Production Build & Local Production Test
```bash
npm run build
NODE_ENV=production npm start
```

---

## Deploying to Production (Vercel Frontend + Persistent Backend)

> **Important Note About SQLite & Vercel:**  
> Vercel Serverless Functions use an ephemeral, read-only/temporary filesystem that resets on cold starts and redeployments. **Do not store a SQLite database inside a Vercel serverless function**, or saved notes, tasks, events, and reminders will disappear.  
>
> Instead, either:
> - **Option A (Recommended for Vercel)**: Deploy the **React/Vite frontend on Vercel** (`vercel.json` included) and host the **Express + SQLite backend** on a persistent Node host with a mounted disk (**Render**, **Railway**, **Fly.io**, or **Google Cloud Run**).
> - **Option B (Single-Service)**: Deploy the entire full-stack Node app (`npm run build && npm start`) to **Render**, **Railway**, or **Fly.io** with a persistent disk mounted at `/var/data`.

### Option A: Vercel (Frontend) + Render / Railway (Backend)

#### Step 1 — Deploy the Persistent Backend (Render / Railway / Fly.io)
1. Push this repository to GitHub.
2. Create a new **Web Service** (Node.js 22+).
3. Set the **Build Command**:
   ```bash
   npm install
   ```
   *(Or `npm install && npm run build` if you also want the backend to serve static files directly.)*
4. Set the **Start Command**:
   ```bash
   npm start
   ```
5. Attach a **Persistent Disk / Volume** mounted at `/var/data`.
6. Configure Backend Environment Variables:
   - `NODE_ENV=production`
   - `PORT=3000` *(or let the host inject `PORT`)*
   - `DATABASE_PATH=/var/data/quicknote.db`
   - `ALLOWED_ORIGINS=https://your-project.vercel.app` *(comma-separated for multiple domains; no trailing slash required)*
   - `LOG_REQUESTS=true` *(optional, logs every `/api` request)*
7. Verify backend health after deployment:
   ```text
   GET https://your-backend-url.onrender.com/api/health
   -> { "status": "ok", "database": "connected", "uptimeSeconds": ... }
   ```

#### Step 2 — Deploy the Frontend on Vercel
1. Import the same GitHub repository into **Vercel**.
2. Vercel detects Vite automatically via `vercel.json` (`npm run build` -> `dist/`, with SPA fallback rewrites).
3. Add the Vercel Environment Variable:
   - `VITE_API_URL=https://your-backend-url.onrender.com` *(exact origin of your deployed backend, no trailing slash)*
4. Deploy (or redeploy after setting `VITE_API_URL`, since Vite reads `VITE_*` variables at build time).

---

## API Endpoints

All endpoints return JSON and validate request bodies before touching SQLite:

- **Health**: `GET /api/health`
- **Notes**: `GET /api/notes`, `POST /api/notes`, `PUT /api/notes/:id`, `DELETE /api/notes/:id`
- **Tasks**: `GET /api/tasks`, `POST /api/tasks`, `PUT /api/tasks/:id`, `DELETE /api/tasks/:id`
- **Calendar Events**: `GET /api/events`, `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`
- **Reminders**: `GET /api/reminders`, `POST /api/reminders`, `PUT /api/reminders/:id`, `DELETE /api/reminders/:id`
