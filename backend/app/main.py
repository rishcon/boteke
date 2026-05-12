from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import app.models  # noqa: F401 — ensures all models are loaded before routers
from app.api import auth, bots, buttons, forms, leads, webhook, admin, scenarios, ai
from app.core.config import settings

app = FastAPI(title="Boteke API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/auth", tags=["auth"])
app.include_router(bots.router, prefix="/bots", tags=["bots"])
app.include_router(buttons.router, tags=["buttons"])
app.include_router(forms.router, tags=["forms"])
app.include_router(leads.router, tags=["leads"])
app.include_router(scenarios.router, tags=["scenarios"])
app.include_router(ai.router, tags=["ai"])
app.include_router(webhook.router, prefix="/webhook", tags=["webhook"])
# Admin-code endpoint lives under /bots prefix (bot owner action)
app.include_router(admin.bot_router, prefix="/bots", tags=["notifications"])
# Platform admin panel
app.include_router(admin.router, prefix="/admin", tags=["admin"])


@app.get("/")
async def root():
    return {"status": "ok", "service": "Boteke API"}
