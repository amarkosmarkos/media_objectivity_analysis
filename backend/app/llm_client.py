"""Azure OpenAI GPT-4o integration for topic summarization and beneficiary analysis."""
import json
import logging
import os
from typing import Any

from openai import AzureOpenAI

from app.models import NewsCluster, PoliticalBeneficiary

logger = logging.getLogger(__name__)


def _get_client() -> AzureOpenAI:
    return AzureOpenAI(
        azure_endpoint=os.environ["AZURE_OPENAI_ENDPOINT"],
        api_key=os.environ["AZURE_OPENAI_API_KEY"],
        api_version=os.getenv("AZURE_OPENAI_API_VERSION", "2024-10-21"),
    )


def _deployment() -> str:
    return os.environ.get("AZURE_OPENAI_DEPLOYMENT", "gpt-4o")


# ──────────────────────── Topic summarization ────────────────────────

def summarize_cluster(cluster: NewsCluster) -> str:
    """Generate a concise Spanish-language summary of the event covered by the cluster."""
    titles = "\n".join(f"- [{h.newspaper}] {h.title}" for h in cluster.headlines)

    prompt = (
        "A continuación tienes un conjunto de titulares de prensa española "
        "sobre el mismo evento noticioso:\n\n"
        f"{titles}\n\n"
        "Genera un resumen de UNA sola frase (máximo 25 palabras) en español "
        "que describa de forma objetiva y neutral el evento. "
        "No menciones medios. Responde SOLO con la frase."
    )

    try:
        client = _get_client()
        resp = client.chat.completions.create(
            model=_deployment(),
            messages=[{"role": "user", "content": prompt}],
            temperature=0.3,
            max_tokens=80,
        )
        return resp.choices[0].message.content.strip()
    except Exception as exc:
        logger.error("LLM summarization failed: %s", exc)
        return cluster.headlines[0].title if cluster.headlines else "Evento sin resumen"


# ──────────────────────── Political beneficiary ────────────────────────

_BENEFICIARY_SCHEMA = {
    "entity": "string — partido o actor político más beneficiado",
    "confidence": "float 0-1",
    "reasoning": "string — razonamiento paso a paso",
    "sentiment_scores": "dict {medio: float} — score de sentimiento hacia la entidad beneficiada",
}


def determine_beneficiary(
    cluster: NewsCluster,
    entity_sentiment: dict[str, dict[str, float]],
) -> PoliticalBeneficiary | None:
    """Ask GPT-4o which political actor benefits most from the aggregate coverage."""
    if not entity_sentiment:
        return None

    headlines_text = "\n".join(
        f"- [{h.newspaper}] {h.title}" for h in cluster.headlines
    )
    sentiment_text = json.dumps(entity_sentiment, ensure_ascii=False, indent=2)

    prompt = (
        "Dado el siguiente conjunto de titulares sobre el mismo evento político:\n"
        f"{headlines_text}\n\n"
        "Y los siguientes scores de sentimiento por entidad política por medio:\n"
        f"{sentiment_text}\n\n"
        "Determina:\n"
        "1. Qué actor político se ve más beneficiado por la cobertura agregada\n"
        "2. Qué medio muestra mayor sesgo favorable hacia ese actor\n"
        "3. Razona paso a paso basándote únicamente en los datos proporcionados\n\n"
        "Responde ÚNICAMENTE en JSON con este schema:\n"
        f"{json.dumps(_BENEFICIARY_SCHEMA, ensure_ascii=False, indent=2)}\n\n"
        "No incluyas texto fuera del JSON."
    )

    try:
        client = _get_client()
        resp = client.chat.completions.create(
            model=_deployment(),
            messages=[{"role": "user", "content": prompt}],
            temperature=0.2,
            max_tokens=500,
        )
        raw = resp.choices[0].message.content.strip()
        raw = _extract_json(raw)
        data = json.loads(raw)
        return PoliticalBeneficiary(
            entity=data.get("entity", "Desconocido"),
            confidence=float(data.get("confidence", 0.5)),
            reasoning=data.get("reasoning", ""),
            sentiment_scores=data.get("sentiment_scores", {}),
        )
    except Exception as exc:
        logger.error("LLM beneficiary analysis failed: %s", exc)
        return None


def _extract_json(text: str) -> str:
    """Strip markdown code fences if present."""
    text = text.strip()
    if text.startswith("```"):
        lines = text.split("\n")
        lines = [l for l in lines if not l.strip().startswith("```")]
        text = "\n".join(lines)
    return text
