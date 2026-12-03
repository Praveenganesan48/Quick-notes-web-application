# Quick Note — Personal Organizer

Quick Note is a full-stack personal organizer built with **React**, **Express**, and **SQLite (`node:sqlite`)**. It stores notes, tasks, calendar events, and reminders permanently in a SQLite database via REST APIs.

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite
- **Backend**: Node.js 22+, Express 4 (`server.ts`)
- **Database**: SQLite (`node:sqlite` in `server/db.ts`, WAL mode)

---

## Why Vercel Alone Returns HTTP 404 on `/api/*`

Vercel hosts the **static React/Vite frontend** (`dist/` via `vercel.json`), **not** the Express + SQLite backend (`server.ts`).  
If `VITE_API_URL` is not set in Vercel, the frontend calls `/api/notes`, `/api/tasks`, `/api/events`, and `/api/reminders` on the Vercel domain itself (`https://quick-notes-web-application.vercel.app/api/...`), which returns **HTTP 404**.

To connect Vercel to the real persistent backend:

### Step 1 — Deploy the Express + SQLite Backend (Render / Railway / Fly.io)
A `render.yaml` Blueprint is included in this repository:
1. Push your latest code to GitHub.
2. In **Render**, create a new **Blueprint** (or **Web Service**) from your GitHub repo (`Node.js 22+`).
3. Ensure these settings / environment variables are active:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
   - **Persistent Disk**: Mount `/var/data`
   - `NODE_ENV=production`
   - `DATABASE_PATH=/var/data/quicknote.db`
   - `ALLOWED_ORIGINS=https://quick-notes-web-application.vercel.app`
4. Verify your deployed backend URL responds with:
   ```text
   GET https://<your-backend-url>/api/health
   -> { "status": "ok", "database": "connected", "uptimeSeconds": ... }
   ```

### Step 2 — Configure Vercel Frontend (`quick-notes-web-application.vercel.app`)
1. Open your Vercel Project **Settings → Environment Variables**.
2. Add:
   - Name: `VITE_API_URL`
   - Value: `https://<your-backend-url>` *(your Render/Railway backend origin, without `/api`)*
3. Trigger a **Redeploy** in Vercel (Vite embeds `VITE_*` variables at build time).

---

## Running Locally

1. **Install dependencies** (Node.js 22+):
   ```bash
   npm install
   ```
2. **Start development server** (Express API + Vite together on port 3000):
   ```bash
   npm run dev
   ```
3. **Production build & local production server**:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

---

## API Endpoints

- **Health**: `GET /api/health`, `GET /health`
- **Notes**: `GET /api/notes`, `POST /api/notes`, `PUT /api/notes/:id`, `PATCH /api/notes/:id`, `DELETE /api/notes/:id`
- **Tasks**: `GET /api/tasks`, `POST /api/tasks`, `PUT /api/tasks/:id`, `PATCH /api/tasks/:id`, `DELETE /api/tasks/:id`
- **Calendar Events**: `GET /api/events`, `POST /api/events`, `PUT /api/events/:id`, `PATCH /api/events/:id`, `DELETE /api/events/:id`
- **Reminders**: `GET /api/reminders`, `POST /api/reminders`, `PUT /api/reminders/:id`, `PATCH /api/reminders/:id`, `DELETE /api/reminders/:id`
