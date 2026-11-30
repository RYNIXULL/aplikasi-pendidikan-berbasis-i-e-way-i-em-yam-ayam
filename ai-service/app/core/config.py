from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_env: str = "development"
    port: int = 8000
    internal_service_token: str = "dev-only-internal-service-token-replace"
    internal_hmac_secret: str = "dev-only-internal-hmac-secret-replace-32"

    ai_provider: str = "gemini"
    ai_fallback_order: str = "openrouter,nvidia_glm,zai,gemini"
    agent_bridge_dir: str = ""
    agent_bridge_timeout_seconds: int = 240
    gemini_api_key: str = ""
    gemini_model_fast: str = "gemini-2.5-flash"
    gemini_model_quality: str = "gemini-2.5-flash"
    gemini_embedding_model: str = "gemini-embedding-001"

    openrouter_api_key: str = ""
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    openrouter_model_fast: str = "google/gemini-2.5-flash"
    openrouter_model_quality: str = "google/gemini-2.5-flash"

    nvidia_nim_base_url: str = "https://integrate.api.nvidia.com/v1"
    nvidia_glm_api_key: str = ""
    nvidia_glm_model: str = "z-ai/glm-5-3-flash"
    nvidia_nemotron_parse_api_key: str = ""
    nvidia_nemotron_parse_model: str = "nvidia/nemotron-3.5-parse"
    nvidia_rfd4_proteina_api_key: str = ""
    nvidia_rfd4_proteina_model: str = "rfd4-proteina"

    zai_api_key: str = ""
    zai_base_url: str = "https://open.bigmodel.cn/api/paas/v4"
    zai_model: str = "glm-4.5-flash"

    ocr_enabled: bool = False
    max_pages_per_document: int = 150
    max_validation_retries: int = 2


@lru_cache
def get_settings() -> Settings:
    return Settings()
