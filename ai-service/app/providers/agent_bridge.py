import asyncio
import hashlib
import json
import math
import os
import tempfile
import time
import uuid
from pathlib import Path
from typing import Any, TypeVar
from pydantic import BaseModel
from app.core.config import get_settings
from app.providers.base import AIProvider
from app.schemas.contracts import UsageMetrics

T = TypeVar("T", bound=BaseModel)


class AgentBridgeProvider(AIProvider):
    """Development-only Agent-in-the-Loop AIProvider.

    Writes structured prompts to `<bridge_dir>/pending/<req_id>.json` and awaits
    validated JSON responses written to `<bridge_dir>/responses/<req_id>.json`.
    """

    def __init__(self) -> None:
        settings = get_settings()
        if settings.app_env == "production":
            raise RuntimeError("AgentBridgeProvider cannot be used in production.")
        base = settings.agent_bridge_dir.strip() or str(
            Path(tempfile.gettempdir()) / "eduforge_agent_bridge"
        )
        self._root = Path(base)
        self._pending = self._root / "pending"
        self._responses = self._root / "responses"
        self._done = self._root / "done"
        self._timeout = max(30, settings.agent_bridge_timeout_seconds)

        for d in (self._pending, self._responses, self._done):
            d.mkdir(parents=True, exist_ok=True)

    def _write_pending(self, req_id: str, payload: dict[str, Any]) -> Path:
        tmp = self._pending / f"{req_id}.tmp"
        target = self._pending / f"{req_id}.json"
        tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        os.replace(tmp, target)
        return target

    async def _await_response(self, req_id: str) -> dict[str, Any]:
        resp_path = self._responses / f"{req_id}.json"
        pending_path = self._pending / f"{req_id}.json"
        deadline = time.monotonic() + self._timeout

        while time.monotonic() < deadline:
            if resp_path.exists():
                # Brief pause in case writer did not use atomic replace
                await asyncio.sleep(0.15)
                raw = resp_path.read_text(encoding="utf-8").strip()
                if raw:
                    parsed = json.loads(raw)
                    try:
                        if pending_path.exists():
                            os.replace(pending_path, self._done / f"{req_id}.request.json")
                        os.replace(resp_path, self._done / f"{req_id}.response.json")
                    except OSError:
                        pass
                    return parsed
            await asyncio.sleep(0.4)

        try:
            if pending_path.exists():
                pending_path.unlink()
        except OSError:
            pass
        raise TimeoutError(
            f"AgentBridgeProvider timed out after {self._timeout}s waiting for response {req_id}."
        )

    async def generate_embedding(
        self,
        *,
        texts: list[str],
        output_dimensionality: int = 768,
    ) -> tuple[list[list[float]], UsageMetrics]:
        t0 = time.perf_counter()
        vectors: list[list[float]] = []
        for text in texts:
            digest = hashlib.sha256(text.encode("utf-8")).digest()
            raw = [
                ((digest[i % len(digest)] / 255.0) * 2.0 - 1.0)
                for i in range(output_dimensionality)
            ]
            norm = math.sqrt(sum(v * v for v in raw)) or 1.0
            vectors.append([round(v / norm, 6) for v in raw])
        latency_ms = int((time.perf_counter() - t0) * 1000)
        tokens = sum(max(1, len(t.split())) for t in texts)
        return vectors, UsageMetrics(
            provider="antigravity_agent",
            model="local-hash-embed-768",
            prompt_tokens=tokens,
            completion_tokens=0,
            total_tokens=tokens,
            estimated_cost_usd=0.0,
            latency_ms=latency_ms,
        )

    async def generate_text(
        self,
        *,
        system_instruction: str,
        user_prompt: str,
        tier: str = "fast",
    ) -> tuple[str, UsageMetrics]:
        req_id = f"txt-{uuid.uuid4().hex[:12]}"
        t0 = time.perf_counter()
        self._write_pending(
            req_id,
            {
                "req_id": req_id,
                "kind": "text",
                "tier": tier,
                "system_instruction": system_instruction,
                "user_prompt": user_prompt,
            },
        )
        result = await self._await_response(req_id)
        text = str(result.get("text", "")).strip()
        latency_ms = int((time.perf_counter() - t0) * 1000)
        p_tok = max(1, len(user_prompt.split()))
        c_tok = max(1, len(text.split()))
        return text, UsageMetrics(
            provider="antigravity_agent",
            model="agent-in-the-loop",
            prompt_tokens=p_tok,
            completion_tokens=c_tok,
            total_tokens=p_tok + c_tok,
            estimated_cost_usd=0.0,
            latency_ms=latency_ms,
        )

    async def generate_structured(
        self,
        *,
        system_instruction: str,
        user_prompt: str,
        response_schema: type[T],
        tier: str = "quality",
        context_hint: dict[str, Any] | None = None,
    ) -> tuple[T, UsageMetrics]:
        req_id = f"req-{uuid.uuid4().hex[:12]}"
        t0 = time.perf_counter()
        self._write_pending(
            req_id,
            {
                "req_id": req_id,
                "kind": "structured",
                "schema_name": response_schema.__name__,
                "tier": tier,
                "context_hint": context_hint or {},
                "json_schema": response_schema.model_json_schema(),
                "system_instruction": system_instruction,
                "user_prompt": user_prompt,
            },
        )
        parsed_dict = await self._await_response(req_id)
        validated = response_schema.model_validate(parsed_dict)
        latency_ms = int((time.perf_counter() - t0) * 1000)
        p_tok = max(1, len(user_prompt.split()))
        c_tok = max(1, len(json.dumps(parsed_dict, ensure_ascii=False).split()))
        return validated, UsageMetrics(
            provider="antigravity_agent",
            model="agent-in-the-loop",
            prompt_tokens=p_tok,
            completion_tokens=c_tok,
            total_tokens=p_tok + c_tok,
            estimated_cost_usd=0.0,
            latency_ms=latency_ms,
        )
