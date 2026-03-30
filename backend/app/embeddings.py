import logging
from functools import lru_cache

import numpy as np
from sentence_transformers import SentenceTransformer

from app.models import Headline

logger = logging.getLogger(__name__)

MODEL_NAME = "sentence-transformers/paraphrase-multilingual-mpnet-base-v2"


@lru_cache(maxsize=1)
def _load_model() -> SentenceTransformer:
    logger.info("Loading sentence-transformer model: %s", MODEL_NAME)
    return SentenceTransformer(MODEL_NAME)


def generate_embeddings(headlines: list[Headline]) -> list[Headline]:
    """Attach embedding vectors to each headline in-place and return them."""
    if not headlines:
        return headlines

    model = _load_model()
    titles = [h.title for h in headlines]

    logger.info("Generating embeddings for %d headlines…", len(titles))
    vectors: np.ndarray = model.encode(titles, show_progress_bar=False, normalize_embeddings=True)

    for headline, vec in zip(headlines, vectors):
        headline.embedding = vec.tolist()

    return headlines


def embed_single(text: str) -> list[float]:
    """Generate an embedding for a single text string."""
    model = _load_model()
    vec = model.encode([text], normalize_embeddings=True)[0]
    return vec.tolist()
