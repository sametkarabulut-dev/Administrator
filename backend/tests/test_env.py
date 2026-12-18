import os

from backend.run import agent_environment


def test_local_env(tmp_path, monkeypatch):
    monkeypatch.delenv("SERVICE_KEY", raising=False)
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    path = tmp_path / ".env"
    path.write_text("SERVICE_KEY=test-service\nDEEPSEEK_API_KEY=test-agent\n", encoding="utf-8-sig")
    agent = agent_environment(path)
    assert agent["SERVICE_KEY"] == os.environ["SERVICE_KEY"] == "test-service"
    assert agent["DEEPSEEK_API_KEY"] == "test-agent"
    assert "DEEPSEEK_API_KEY" not in os.environ


def test_no_env(tmp_path, monkeypatch):
    monkeypatch.delenv("SERVICE_KEY", raising=False)
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    agent = agent_environment(tmp_path / ".env")
    assert agent["SERVICE_KEY"] == os.environ["SERVICE_KEY"]
    assert len(agent["SERVICE_KEY"]) == 64
    assert not agent["DEEPSEEK_API_KEY"]
