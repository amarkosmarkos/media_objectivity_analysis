import logging

import hdbscan
import numpy as np

from app.models import Headline, NewsCluster

logger = logging.getLogger(__name__)

MIN_CLUSTER_SIZE = 3
MIN_SAMPLES = 2
COHERENCE_THRESHOLD = 0.45


def _cosine_similarity_matrix(vecs: np.ndarray) -> np.ndarray:
    """Cosine similarity between all pairs. Vectors must be L2-normalized."""
    return vecs @ vecs.T


def _cluster_coherence(embeddings: np.ndarray) -> float:
    """Average pairwise cosine similarity within a set of embeddings."""
    if len(embeddings) < 2:
        return 1.0
    sim = _cosine_similarity_matrix(embeddings)
    n = len(sim)
    triu_indices = np.triu_indices(n, k=1)
    return float(np.mean(sim[triu_indices]))


def cluster_headlines(
    headlines: list[Headline],
    min_cluster_size: int = MIN_CLUSTER_SIZE,
    min_samples: int = MIN_SAMPLES,
    coherence_threshold: float = COHERENCE_THRESHOLD,
) -> list[NewsCluster]:
    """
    Group headlines about the same event using HDBSCAN on their embeddings.

    Filters applied:
      1. HDBSCAN with conservative min_samples to avoid loose groupings
      2. Only clusters with ≥2 distinct newspapers
      3. Coherence check: average intra-cluster cosine similarity must exceed threshold
    """
    if len(headlines) < min_cluster_size:
        return []

    all_embeddings = np.array([h.embedding for h in headlines])

    clusterer = hdbscan.HDBSCAN(
        min_cluster_size=min_cluster_size,
        min_samples=min_samples,
        metric="euclidean",
        cluster_selection_method="eom",
    )
    labels = clusterer.fit_predict(all_embeddings)

    label_set = set(labels)
    label_set.discard(-1)

    clusters: list[NewsCluster] = []
    rejected_newspapers = 0
    rejected_coherence = 0

    for label in sorted(label_set):
        indices = [i for i, l in enumerate(labels) if l == label]
        cluster_headlines_list = [headlines[i] for i in indices]

        newspapers = {h.newspaper for h in cluster_headlines_list}
        if len(newspapers) < 2:
            rejected_newspapers += 1
            continue

        cluster_embs = all_embeddings[indices]
        coherence = _cluster_coherence(cluster_embs)
        if coherence < coherence_threshold:
            rejected_coherence += 1
            logger.debug(
                "Cluster %d rejected: coherence %.3f < %.3f (%d headlines)",
                label, coherence, coherence_threshold, len(indices),
            )
            continue

        clusters.append(NewsCluster(headlines=cluster_headlines_list))

    logger.info(
        "HDBSCAN: %d raw clusters, %d kept, %d rejected (single-newspaper=%d, low-coherence=%d) from %d headlines",
        len(label_set), len(clusters), rejected_newspapers + rejected_coherence,
        rejected_newspapers, rejected_coherence, len(headlines),
    )
    return clusters
