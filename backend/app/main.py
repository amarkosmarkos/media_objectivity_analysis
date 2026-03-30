import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Security, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import APIKeyHeader

from app.models import NewsClusterPublic, NewspaperStats, BiasMapPoint, PartyMediaMatrix
from app.database import init_db, close_db
from app.store import (
    get_clusters_public,
    get_cluster_public,
    get_newspaper_stats,
    get_bias_map,
    get_party_media_matrix,
    get_last_update,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

_api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)


def _require_api_key(key: str | None = Security(_api_key_header)):
    expected = os.getenv("REFRESH_API_KEY", "")
    if not expected or key != expected:
        raise HTTPException(status_code=403, detail="Invalid or missing API key")


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    logger.info("Database connection established.")
    yield
    await close_db()


app = FastAPI(
    title="Objetividad medida — Prensa española",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health():
    last = await get_last_update()
    clusters = await get_clusters_public()
    return {
        "status": "ok",
        "clusters_count": len(clusters),
        "last_update": last,
    }


@app.get("/api/clusters", response_model=list[NewsClusterPublic])
async def list_clusters():
    return await get_clusters_public()


@app.get("/api/clusters/{cluster_id}", response_model=NewsClusterPublic)
async def get_cluster(cluster_id: str):
    c = await get_cluster_public(cluster_id)
    if not c:
        raise HTTPException(status_code=404, detail="Cluster not found")
    return c


@app.get("/api/newspapers", response_model=list[NewspaperStats])
async def list_newspapers():
    return await get_newspaper_stats()


@app.get("/api/bias-map", response_model=list[BiasMapPoint])
async def bias_map():
    return await get_bias_map()


@app.get("/api/party-media-matrix", response_model=PartyMediaMatrix)
async def party_media_matrix():
    return await get_party_media_matrix()


@app.post("/api/refresh")
async def refresh(_: None = Depends(_require_api_key)):
    from app.pipeline import execute_pipeline
    await execute_pipeline()
    clusters = await get_clusters_public()
    return {"status": "ok", "clusters": len(clusters)}
