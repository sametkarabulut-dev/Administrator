"""Windows başlatıcısında iki servis aynı geçici anahtarı kullanır."""
import os
import secrets
import subprocess

import uvicorn


if __name__ == "__main__":
    os.environ["SERVICE_KEY"] = os.getenv("SERVICE_KEY") or secrets.token_hex(32)
    agent = subprocess.Popen(["node", "agent/server.mjs"])
    try:
        uvicorn.run("backend.main:app", host="127.0.0.1", port=8000)
    finally:
        agent.terminate()
        agent.wait()
