# class-web

The project is intentionally split into two deployable layers:

- `frontend/` — React/Vite UI for Vercel. Set Vercel Root Directory to `frontend`.
- `backend/` — Express API for Render. Set Render Root Directory to `backend`, build with `npm install`, and start with `npm start`.

## Local development

Install both layers with `npm run install:all`. Run the UI with `npm run dev` and the API with `npm run backend:dev` in a second terminal. The API exposes `GET /health` and a placeholder `POST /api/chat` endpoint for the next AI integration step.

The root package only orchestrates the two layers for local development and WebDev Preview; application source stays inside `frontend/` and `backend/`.
