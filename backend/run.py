"""Proje kökündeki .env dosyasından yerel servisleri yapılandırır."""
import os
import secrets
import subprocess
from pathlib import Path

import uvicorn
from dotenv import dotenv_values


def agent_environment(path):
    config = dotenv_values(path, encoding="utf-8-sig")
    os.environ["SERVICE_KEY"] = os.getenv("SERVICE_KEY") or config.get("SERVICE_KEY") or secrets.token_hex(32)
    env = os.environ.copy()
    env["DEEPSEEK_API_KEY"] = os.getenv("DEEPSEEK_API_KEY") or config.get("DEEPSEEK_API_KEY") or ""
    return env


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    agent = subprocess.Popen(["node", "agent/server.mjs"], cwd=root, env=agent_environment(root / ".env"))
    try:
        uvicorn.run("backend.main:app", host="127.0.0.1", port=8000)
    finally:
        agent.terminate()
        agent.wait()
