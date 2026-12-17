"""Windows başlatıcısında iki servis aynı geçici anahtarı kullanır."""
import os
import secrets
import subprocess
from pathlib import Path

import uvicorn


if __name__ == "__main__":
    os.environ["SERVICE_KEY"] = os.getenv("SERVICE_KEY") or secrets.token_hex(32)
    config = Path.home() / ".kis-kalkani" / "deepseek.env"
    agent = subprocess.Popen(["node", f"--env-file-if-exists={config}", "agent/server.mjs"])
    try:
        uvicorn.run("backend.main:app", host="127.0.0.1", port=8000)
    finally:
        agent.terminate()
        agent.wait()
