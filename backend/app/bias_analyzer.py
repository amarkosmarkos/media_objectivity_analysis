"""
Three academically-grounded bias analysis techniques:
  1. Target-dependent Sentiment Analysis (pysentimiento)
  2. Word Choice and Labeling (WCL)
  3. Coverage Gap Analysis
"""
import logging
import re
from collections import defaultdict
from functools import lru_cache

import numpy as np
import spacy

from app.models import (
    BiasAnalysis,
    Headline,
    NewsCluster,
    NEWSPAPER_FEEDS,
    SPANISH_POLITICAL_ENTITIES,
    PARTY_CANONICAL,
)

logger = logging.getLogger(__name__)

# ──────────────────────────── lazy-loaded NLP models ────────────────────────────

@lru_cache(maxsize=1)
def _load_spacy():
    logger.info("Loading spaCy model…")
    return spacy.load("es_core_news_lg")


@lru_cache(maxsize=1)
def _load_sentiment_analyzer():
    logger.info("Loading pysentimiento sentiment analyzer…")
    from pysentimiento import create_analyzer
    return create_analyzer(task="sentiment", lang="es")


# Emotionally charged words commonly used in Spanish media for WCL
_CHARGED_LEXICON: set[str] = {
    "escándalo", "desastre", "caos", "crisis", "polémica", "bochorno",
    "vergüenza", "imputado", "corrupto", "corrupción", "fraude", "traición",
    "mentira", "engaño", "estafa", "ataque", "amenaza", "colapso",
    "catástrofe", "inaceptable", "indignante", "inadmisible", "aberrante",
    "letal", "brutal", "radical", "extremista", "fanático", "peligroso",
    "demoledor", "fulminante", "devastador", "escandaloso", "denuncia",
    "histórico", "extraordinario", "triunfo", "logro", "éxito", "hazaña",
    "valiente", "ejemplar", "impecable", "brillante", "magnífico", "heroico",
    "revolucionario", "contundente", "arrollador",
    "hundimiento", "fracaso", "derrota", "humillación", "ridículo",
    "sumisión", "dictadura", "tiranía", "autoritario", "golpe",
    "saqueo", "expolio", "despilfarro", "chiringuito",
}

ALL_NEWSPAPERS = set(NEWSPAPER_FEEDS.keys())


# ──────────────────────────── Technique 1: Sentiment ────────────────────────────

def _detect_political_entities(text: str) -> list[str]:
    """Find political entities in text using both spaCy NER and a curated list."""
    nlp = _load_spacy()
    doc = nlp(text)

    found: set[str] = set()
    for ent in doc.ents:
        if ent.label_ in ("PER", "ORG", "MISC"):
            canonical = PARTY_CANONICAL.get(ent.text)
            if canonical:
                found.add(canonical)

    for entity in SPANISH_POLITICAL_ENTITIES:
        if entity.lower() in text.lower():
            canonical = PARTY_CANONICAL.get(entity, entity)
            found.add(canonical)

    return list(found)


def _sentiment_score(text: str) -> float:
    """Return sentiment score in [-1, 1] range using pysentimiento."""
    analyzer = _load_sentiment_analyzer()
    result = analyzer.predict(text)
    probas = result.probas
    return probas.get("POS", 0) - probas.get("NEG", 0)


def target_dependent_sentiment(cluster: NewsCluster) -> dict[str, dict[str, float]]:
    """
    Technique 1 — For each headline, detect political entities and measure
    the headline's sentiment *with respect to* those entities.
    Returns {newspaper: {party: sentiment_score}}.
    """
    result: dict[str, dict[str, list[float]]] = defaultdict(lambda: defaultdict(list))

    for h in cluster.headlines:
        entities = _detect_political_entities(h.title)
        if not entities:
            continue
        score = _sentiment_score(h.title)
        for entity in entities:
            result[h.newspaper][entity].append(score)

    averaged: dict[str, dict[str, float]] = {}
    for newspaper, entity_scores in result.items():
        averaged[newspaper] = {
            entity: round(float(np.mean(scores)), 4)
            for entity, scores in entity_scores.items()
        }
    return averaged


# ──────────────────────────── Technique 2: WCL ────────────────────────────

def word_choice_labeling(cluster: NewsCluster) -> tuple[dict[str, list[str]], float]:
    """
    Technique 2 — Compare vocabulary across newspapers for the same event.
    Returns:
      - highlights: {newspaper: [charged_words_found]}
      - framing_diversity: float 0..1 (how different the vocabularies are)
    """
    highlights: dict[str, list[str]] = {}
    all_tokens_per_paper: list[set[str]] = []

    nlp = _load_spacy()

    for h in cluster.headlines:
        doc = nlp(h.title.lower())
        tokens = {t.lemma_ for t in doc if t.is_alpha and not t.is_stop}
        charged = [w for w in tokens if w in _CHARGED_LEXICON]
        highlights[h.newspaper] = highlights.get(h.newspaper, []) + charged
        all_tokens_per_paper.append(tokens)

    # Framing diversity: average pairwise Jaccard distance
    if len(all_tokens_per_paper) < 2:
        return highlights, 0.0

    distances: list[float] = []
    for i in range(len(all_tokens_per_paper)):
        for j in range(i + 1, len(all_tokens_per_paper)):
            a, b = all_tokens_per_paper[i], all_tokens_per_paper[j]
            union = a | b
            if not union:
                continue
            jaccard = len(a & b) / len(union)
            distances.append(1.0 - jaccard)

    diversity = float(np.mean(distances)) if distances else 0.0
    return highlights, round(min(diversity, 1.0), 4)


# ──────────────────────────── Technique 3: Coverage gap ────────────────────────────

def coverage_gap(cluster: NewsCluster) -> list[str]:
    """
    Technique 3 — Return list of newspapers that did NOT cover this event.
    """
    covering = {h.newspaper for h in cluster.headlines}
    return sorted(ALL_NEWSPAPERS - covering)


# ──────────────────────────── Orchestration ────────────────────────────

def analyze_cluster(cluster: NewsCluster) -> BiasAnalysis:
    """Run all three bias techniques on a single cluster."""
    entity_sentiment = target_dependent_sentiment(cluster)
    wcl_highlights, framing_diversity = word_choice_labeling(cluster)
    gap = coverage_gap(cluster)

    return BiasAnalysis(
        entity_sentiment=entity_sentiment,
        coverage_gap=gap,
        framing_diversity=framing_diversity,
        wcl_highlights=wcl_highlights,
    )
