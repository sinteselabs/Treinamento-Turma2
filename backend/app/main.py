from typing import Any

from fastapi import FastAPI, HTTPException, Request

try:
    from app.adapters.cloudflare import (
        check_d1_schema,
        get_binding,
        handle_scheduled,
        process_queue_batch,
    )
    from app.api.identity import router as identity_router
except ImportError:
    from adapters.cloudflare import (
        check_d1_schema,
        get_binding,
        handle_scheduled,
        process_queue_batch,
    )
    from api.identity import router as identity_router

# D-002: FastAPI is the backend framework.
app = FastAPI(title="Mesa10 API")
# 03-01: cadastro, login, logout e sessão; FR-01, FR-02, NFR-06, D-008.
app.include_router(identity_router)

# EXPERIMENTO (branch exp/medicao-cpu-login, nunca integrar): rotas de medição.
try:
    from app.bench import router as bench_router
except ImportError:
    from bench import router as bench_router
app.include_router(bench_router)

_SMOKE_ALLOWED_ENVS = frozenset({"local", "preview"})


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/health/bindings")
async def health_bindings(request: Request) -> dict[str, Any]:
    """Smoke endpoint for D1, Queue, and Workers AI bindings (01-03 · T-003).

    Disabled outside local/preview environments to avoid exposing operational
    binding metadata in pilot/production.
    """
    env = request.scope.get("env")
    app_env = str(get_binding(env, "APP_ENV") or "")
    if app_env not in _SMOKE_ALLOWED_ENVS:
        raise HTTPException(status_code=404, detail="Not Found")

    d1_status = await check_d1_schema(get_binding(env, "DB"))
    return {
        "status": "ok" if d1_status["ok"] else "degraded",
        "env": app_env,
        "d1": d1_status,
        "queue_bound": get_binding(env, "AUTOMATION_QUEUE") is not None,
        "ai_bound": get_binding(env, "AI") is not None,
    }


# D-003: Cloudflare Python Workers entrypoint (HTTP via ASGI + Queue + Cron).
# Imported lazily so local uvicorn and pytest work outside the Workers runtime.
try:
    import asgi
    from workers import WorkerEntrypoint

    class Default(WorkerEntrypoint):
        async def fetch(self, request: Any) -> Any:
            return await asgi.fetch(app, request.js_object, self.env)

        async def queue(self, batch: Any, *args: Any) -> None:
            await process_queue_batch(batch)

        async def scheduled(
            self,
            controller: Any,
            env: Any = None,
            ctx: Any = None,
        ) -> None:
            await handle_scheduled(controller, env or self.env)
except ImportError:
    Default = None  # type: ignore[assignment]
