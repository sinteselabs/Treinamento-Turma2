from fastapi import FastAPI

# D-002: FastAPI is the backend framework.
app = FastAPI(title="Mesa10 API")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
