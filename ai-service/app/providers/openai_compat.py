import hashlib
import json
import math
import re
import time
from typing import Any, TypeVar
import httpx
from pydantic import BaseModel
from app.providers.base import AIProvider
from app.schemas.contracts import UsageMetrics

T = TypeVar("T", bound=BaseModel)


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    text = raw_text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text, flags=re.IGNORECASE)
        text = re.sub(r"\s*```$", "", text).strip()
    try:
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1 and end > start:
        parsed = json.loads(text[start : end + 1])
        if isinstance(parsed, dict):
            return parsed
    raise ValueError("Model response did not contain a valid JSON object.")


def _fallback_hash_embeddings(
    texts: list[str], output_dimensionality: int = 768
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
        provider="local_hash_fallback",
        model="local-hash-embed-768",
        prompt_tokens=tokens,
        completion_tokens=0,
        total_tokens=tokens,
        estimated_cost_usd=0.0,
        latency_ms=latency_ms,
    )


class OpenAICompatibleProvider(AIProvider):
    """Generic async OpenAI-compatible Chat Completions provider.

    Works with OpenRouter, NVIDIA NIM (GLM / Nemotron / RFD4), and Z.AI.
    """

    def __init__(
        self,
        *,
        provider_name: str,
        api_key: str,
        base_url: str,
        model_fast: str,
        model_quality: str,
        extra_headers: dict[str, str] | None = None,
        timeout_seconds: float = 90.0,
        embedding_delegate: AIProvider | None = None,
    ) -> None:
        if not api_key:
            raise ValueError(f"{provider_name} API key is not configured.")
        self._provider_name = provider_name
        self._api_key = api_key
        self._base_url = base_url.rstrip("/")
        self._model_fast = model_fast
        self._model_quality = model_quality
        self._extra_headers = extra_headers or {}
        self._timeout = timeout_seconds
        self._embedding_delegate = embedding_delegate

    def _headers(self) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
            **self._extra_headers,
        }

    async def _chat_completion(
        self,
        *,
        model: str,
        system_instruction: str,
        user_prompt: str,
        expect_json: bool = False,
    ) -> tuple[str, UsageMetrics]:
        t0 = time.perf_counter()
        payload: dict[str, Any] = {
            "model": model,
            "messages": [
                {"role": "system", "content": system_instruction},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": 0.2 if expect_json else 0.4,
        }
        if expect_json:
            payload["response_format"] = {"type": "json_object"}

        url = f"{self._base_url}/chat/completions"
        async with httpx.AsyncClient(timeout=self._timeout) as client:
            resp = await client.post(url, headers=self._headers(), json=payload)
            if resp.status_code == 400 and expect_json:
                # Some OpenAI-compatible endpoints reject response_format; retry without it
                payload.pop("response_format", None)
                resp = await client.post(url, headers=self._headers(), json=payload)
            resp.raise_for_status()
            body = resp.json()

        choices = body.get("choices") or []
        if not choices:
            raise RuntimeError(f"{self._provider_name} returned empty choices.")
        message = choices[0].get("message") or {}
        content = message.get("content") or ""
        if isinstance(content, list):
            content = "".join(
                part.get("text", "") for part in content if isinstance(part, dict)
            )
        content_str = str(content).strip()

        usage_raw = body.get("usage") or {}
        prompt_tokens = int(usage_raw.get("prompt_tokens") or max(1, len(user_prompt.split())))
        completion_tokens = int(
            usage_raw.get("completion_tokens") or max(1, len(content_str.split()))
        )
        total_tokens = int(usage_raw.get("total_tokens") or (prompt_tokens + completion_tokens))
        latency_ms = int((time.perf_counter() - t0) * 1000)

        return content_str, UsageMetrics(
            provider=self._provider_name,
            model=model,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            total_tokens=total_tokens,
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
        model = self._model_quality if tier == "quality" else self._model_fast
        return await self._chat_completion(
            model=model,
            system_instruction=system_instruction,
            user_prompt=user_prompt,
            expect_json=False,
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
        model = self._model_quality if tier == "quality" else self._model_fast
        schema_json = json.dumps(response_schema.model_json_schema(), ensure_ascii=False)
        augmented_system = (
            f"{system_instruction}\n\n"
            f"STRICT JSON SCHEMA ({response_schema.__name__}):\n{schema_json}\n"
            "Return ONLY a valid JSON object conforming strictly to the schema above."
        )
        raw_text, usage = await self._chat_completion(
            model=model,
            system_instruction=augmented_system,
            user_prompt=user_prompt,
            expect_json=True,
        )
        parsed_dict = _extract_json_object(raw_text)
        validated = response_schema.model_validate(parsed_dict)
        return validated, usage

    async def generate_embedding(
        self,
        *,
        texts: list[str],
        output_dimensionality: int = 768,
    ) -> tuple[list[list[float]], UsageMetrics]:
        if self._embedding_delegate is not None:
            try:
                return await self._embedding_delegate.generate_embedding(
                    texts=texts,
                    output_dimensionality=output_dimensionality,
                )
            except Exception:
                pass
        return _fallback_hash_embeddings(texts, output_dimensionality)


class MultiModelRouterProvider(AIProvider):
    """Tries multiple configured AIProviders in priority order with automatic failover."""

    def __init__(self, providers: list[tuple[str, AIProvider]]) -> None:
        if not providers:
            raise ValueError("MultiModelRouterProvider requires at least one configured provider.")
        self._providers = providers

    async def generate_text(
        self,
        *,
        system_instruction: str,
        user_prompt: str,
        tier: str = "fast",
    ) -> tuple[str, UsageMetrics]:
        errors: list[str] = []
        for name, prov in self._providers:
            try:
                return await prov.generate_text(
                    system_instruction=system_instruction,
                    user_prompt=user_prompt,
                    tier=tier,
                )
            except Exception as exc:
                errors.append(f"{name}: {type(exc).__name__}")
        raise RuntimeError(f"All configured AI providers failed ({'; '.join(errors)}).")

    async def generate_structured(
        self,
        *,
        system_instruction: str,
        user_prompt: str,
        response_schema: type[T],
        tier: str = "quality",
        context_hint: dict[str, Any] | None = None,
    ) -> tuple[T, UsageMetrics]:
        errors: list[str] = []
        for name, prov in self._providers:
            try:
                return await prov.generate_structured(
                    system_instruction=system_instruction,
                    user_prompt=user_prompt,
                    response_schema=response_schema,
                    tier=tier,
                    context_hint=context_hint,
                )
            except Exception as exc:
                errors.append(f"{name}: {type(exc).__name__}")
        raise RuntimeError(f"All configured AI providers failed ({'; '.join(errors)}).")

    async def generate_embedding(
        self,
        *,
        texts: list[str],
        output_dimensionality: int = 768,
    ) -> tuple[list[list[float]], UsageMetrics]:
        for _, prov in self._providers:
            try:
                return await prov.generate_embedding(
                    texts=texts,
                    output_dimensionality=output_dimensionality,
                )
            except Exception:
                continue
        return _fallback_hash_embeddings(texts, output_dimensionality)
