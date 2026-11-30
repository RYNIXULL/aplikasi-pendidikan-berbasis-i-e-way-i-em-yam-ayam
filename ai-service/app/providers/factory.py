from app.core.config import Settings, get_settings
from app.providers.agent_bridge import AgentBridgeProvider
from app.providers.base import AIProvider
from app.providers.gemini import GeminiProvider
from app.providers.mock import DeterministicMockProvider
from app.providers.openai_compat import MultiModelRouterProvider, OpenAICompatibleProvider


def _build_single_provider(name: str, settings: Settings) -> AIProvider | None:
    key = name.strip().lower()
    embedding_delegate = GeminiProvider() if settings.gemini_api_key else None

    if key == "gemini":
        return GeminiProvider() if settings.gemini_api_key else None
    if key == "openrouter":
        if not settings.openrouter_api_key:
            return None
        return OpenAICompatibleProvider(
            provider_name="openrouter",
            api_key=settings.openrouter_api_key,
            base_url=settings.openrouter_base_url,
            model_fast=settings.openrouter_model_fast,
            model_quality=settings.openrouter_model_quality,
            extra_headers={"X-Title": "EduForge AI"},
            embedding_delegate=embedding_delegate,
        )
    if key == "nvidia_glm":
        if not settings.nvidia_glm_api_key:
            return None
        return OpenAICompatibleProvider(
            provider_name="nvidia_glm",
            api_key=settings.nvidia_glm_api_key,
            base_url=settings.nvidia_nim_base_url,
            model_fast=settings.nvidia_glm_model,
            model_quality=settings.nvidia_glm_model,
            embedding_delegate=embedding_delegate,
        )
    if key == "nvidia_nemotron_parse":
        if not settings.nvidia_nemotron_parse_api_key:
            return None
        return OpenAICompatibleProvider(
            provider_name="nvidia_nemotron_parse",
            api_key=settings.nvidia_nemotron_parse_api_key,
            base_url=settings.nvidia_nim_base_url,
            model_fast=settings.nvidia_nemotron_parse_model,
            model_quality=settings.nvidia_nemotron_parse_model,
            embedding_delegate=embedding_delegate,
        )
    if key == "nvidia_rfd4_proteina":
        if not settings.nvidia_rfd4_proteina_api_key:
            return None
        return OpenAICompatibleProvider(
            provider_name="nvidia_rfd4_proteina",
            api_key=settings.nvidia_rfd4_proteina_api_key,
            base_url=settings.nvidia_nim_base_url,
            model_fast=settings.nvidia_rfd4_proteina_model,
            model_quality=settings.nvidia_rfd4_proteina_model,
            embedding_delegate=embedding_delegate,
        )
    if key == "zai":
        if not settings.zai_api_key:
            return None
        return OpenAICompatibleProvider(
            provider_name="zai",
            api_key=settings.zai_api_key,
            base_url=settings.zai_base_url,
            model_fast=settings.zai_model,
            model_quality=settings.zai_model,
            embedding_delegate=embedding_delegate,
        )
    return None


def get_ai_provider() -> AIProvider:
    settings = get_settings()
    if settings.app_env == "test" and settings.ai_provider == "mock":
        return DeterministicMockProvider()
    if settings.ai_provider == "agent_bridge":
        return AgentBridgeProvider()
    if settings.ai_provider == "auto":
        chain: list[tuple[str, AIProvider]] = []
        for candidate in settings.ai_fallback_order.split(","):
            name = candidate.strip().lower()
            if not name:
                continue
            prov = _build_single_provider(name, settings)
            if prov is not None:
                chain.append((name, prov))
        if not chain:
            raise ValueError("AI_PROVIDER=auto has no configured provider API keys.")
        return MultiModelRouterProvider(chain)

    prov = _build_single_provider(settings.ai_provider, settings)
    if prov is not None:
        return prov
    raise ValueError(f"Unsupported or unconfigured AI_PROVIDER: {settings.ai_provider}")
