from pydantic_settings import BaseSettings
from functools import lru_cache

class Settings(BaseSettings):
    # Anthropic
    anthropic_api_key: str

    # JSearch
    jsearch_api_key: str
    jsearch_api_host: str = "jsearch.p.rapidapi.com"

    # Supabase
    supabase_url: str
    supabase_anon_key: str
    supabase_service_key: str

    # Extracta
    extracta_api_key: str = ""

    # App
    app_env: str = "development"
    frontend_url: str = "http://localhost:5173"
    secret_key: str = "change-me-in-production"

    class Config:
        env_file = ".env"
        case_sensitive = False

@lru_cache()
def get_settings() -> Settings:
    return Settings()
