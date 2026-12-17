# India Life Simulator

A deployable browser-based shared-world 3D life simulator starter.

## Included in this MVP
- React + Vite + Three.js 3D city scene with keyboard movement
- Shared player presence using FastAPI WebSockets
- FastAPI REST API, JWT registration/login
- PostgreSQL persistence for users, wallets, purchases and properties
- Starter economy: ₹10,00,000 per new player
- Buy starter assets (apartment, plot, car, grocery business)
- Docker Compose for local development
- Render Blueprint for API + static frontend + managed PostgreSQL

> This is a playable MVP foundation, not a production-scale MMO. WebSocket presence is in-memory per API instance; for multi-instance production, use Redis pub/sub and a managed realtime architecture. Add rate limiting, moderation, secure refresh-token handling, migrations and payment-free anti-cheat validation before public scale.

## Requirements
- Docker Desktop (recommended), or Python 3.11+ and Node.js 20+
- Git

## Run locally with Docker
```bash
cp .env.example .env
docker compose up --build
```
Open http://localhost:5173. API docs: http://localhost:8000/docs.

## Run without Docker
### Backend
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
Set `DATABASE_URL` and `JWT_SECRET` in your environment. For a quick local run, set `DATABASE_URL=sqlite:///./india_life.db`.

### Frontend
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

## Render deployment
1. Push this folder to a GitHub repository.
2. In Render, choose **New > Blueprint** and connect the repository.
3. Render reads `render.yaml` and provisions the API, static site and PostgreSQL database.
4. After deployment, set the frontend `VITE_API_URL` to the API URL and `VITE_WS_URL` to its `wss://.../ws` endpoint if Render does not resolve the Blueprint `fromService` references as expected.
5. Redeploy the static site.

Render Blueprint deployment may require confirming the database plan and region. Keep `JWT_SECRET` private. Never commit `.env`.

## Controls
- WASD / arrow keys: move
- Mouse drag: orbit camera
- Scroll: zoom
- On-screen controls: mobile movement
- Register or sign in to join the shared city

## API overview
- `POST /auth/register`
- `POST /auth/login`
- `GET /me`
- `GET /world/state`
- `POST /economy/purchase`
- `GET /health`
- `WS /ws?token=<JWT>`

## Next production milestones
1. Redis-backed presence and room sharding
2. Server-authoritative movement validation and collision
3. Proper 3D character models, animations, vehicles and interiors
4. Property construction and player-to-player trading with escrow
5. Admin tools, reporting, backups, observability and automated tests
