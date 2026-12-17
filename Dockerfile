FROM node:24-bookworm-slim AS agent
WORKDIR /app
COPY agent/server.mjs agent/
COPY frontend/src/decision.ts frontend/src/
COPY shared/data/competition/yerlesimler.json shared/data/competition/
CMD ["node", "agent/server.mjs"]

FROM node:24-bookworm-slim AS ui
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
COPY shared/ /app/shared/
RUN npm run build

FROM python:3.13-slim AS core
WORKDIR /app
RUN pip install --no-cache-dir uv
COPY backend/pyproject.toml backend/uv.lock backend/
RUN uv sync --project backend --locked --no-dev
COPY backend/ backend/
COPY shared/ shared/
COPY --from=ui /app/frontend/dist frontend/dist
CMD ["backend/.venv/bin/python", "-m", "uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
