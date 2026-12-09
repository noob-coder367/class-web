# class-web

The project is split into two deployable layers:

- `frontend/` — React/Vite UI for Vercel. Set Vercel Root Directory to `frontend`.
- `backend/` — Express API for Render. Set Render Root Directory to `backend`, build with `npm install`, and start with `npm start`.

## AI chat

The frontend sends conversations to `POST /api/chat`. The backend validates and limits the client-provided history, then calls Gemini server-side through `GEMINI_API_KEY`. The key must exist only in Render's environment and is never sent to the browser. The backend uses `gemini-3.8-flash` by default; set `GEMINI_MODEL` only when intentionally selecting another supported model.

Set the Vercel environment variable `VITE_API_URL` to the Render backend URL, for example `https://your-backend.onrender.com`. Set Render `FRONTEND_ORIGIN` to the Vercel URL. Existing UI development commands remain available through the root scripts.

## Local development

Run `npm run install:all`, then run `npm run dev` for the UI and `npm run backend:dev` in a second terminal. To use the real assistant locally, export `GEMINI_API_KEY` in the backend process environment. The API exposes `GET /health` and `POST /api/chat`.
