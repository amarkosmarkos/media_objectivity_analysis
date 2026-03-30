from datetime import datetime
from pydantic import BaseModel, Field
import uuid


def _gen_id() -> str:
    return uuid.uuid4().hex[:12]


# --------------- Core entities ---------------

class Headline(BaseModel):
    id: str = Field(default_factory=_gen_id)
    newspaper: str
    title: str
    url: str
    published_at: datetime
    embedding: list[float] = Field(default_factory=list, exclude=True)


class HeadlinePublic(BaseModel):
    """Headline without embedding — exposed in API responses."""
    id: str
    newspaper: str
    title: str
    url: str
    published_at: datetime


class PoliticalBeneficiary(BaseModel):
    entity: str
    confidence: float = Field(ge=0, le=1)
    reasoning: str
    sentiment_scores: dict[str, float] = Field(default_factory=dict)


class BiasAnalysis(BaseModel):
    entity_sentiment: dict[str, dict[str, float]] = Field(default_factory=dict)
    political_beneficiary: PoliticalBeneficiary | None = None
    coverage_gap: list[str] = Field(default_factory=list)
    framing_diversity: float = Field(default=0.0, ge=0, le=1)
    wcl_highlights: dict[str, list[str]] = Field(default_factory=dict)


class NewsCluster(BaseModel):
    id: str = Field(default_factory=_gen_id)
    topic_summary: str = ""
    headlines: list[Headline] = Field(default_factory=list)
    bias_analysis: BiasAnalysis = Field(default_factory=BiasAnalysis)
    created_at: datetime = Field(default_factory=datetime.utcnow)


class NewsClusterPublic(BaseModel):
    """Cluster response for API — headlines without embeddings."""
    id: str
    topic_summary: str
    headlines: list[HeadlinePublic]
    bias_analysis: BiasAnalysis
    created_at: datetime


class NewspaperStats(BaseModel):
    newspaper: str
    total_headlines: int = 0
    avg_sentiment: float = 0.0
    most_benefited_party: str = ""
    avg_framing_diversity: float = 0.0
    coverage_gap_pct: float = 0.0
    ideological_position: float = 0.0
    bias_intensity: float = 0.0


class BiasMapPoint(BaseModel):
    newspaper: str
    x: float  # ideological spectrum (-1 left … +1 right)
    y: float  # bias intensity (0 … 1)
    size: float  # volume of coverage
    most_benefited_party: str
    avg_wcl_score: float
    coverage_gap_pct: float


class PartyMediaMatrix(BaseModel):
    """
    Aggregated target-dependent sentiment: rows = parties, cols = newspapers.
    scores[i][j] is mean sentiment in [-1, 1] (positive = more favorable tone);
    None if that pair never co-occurs in the corpus.
    """

    parties: list[str]
    newspapers: list[str]
    scores: list[list[float | None]]
    counts: list[list[int | None]]


# --------------- RSS feed config ---------------

NEWSPAPER_FEEDS: dict[str, list[str]] = {
    "El País": [
        "https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/portada",
    ],
    "El Mundo": [
        "https://e00-elmundo.uecdn.es/elmundo/rss/portada.xml",
        "https://e00-elmundo.uecdn.es/elmundo/rss/espana.xml",
        "https://e00-elmundo.uecdn.es/elmundo/rss/economia.xml",
        "https://e00-elmundo.uecdn.es/elmundo/rss/internacional.xml",
    ],
    "ABC": [
        "https://www.abc.es/rss/feeds/abc_portada.xml",
        "https://www.abc.es/rss/feeds/abc_ultima.xml",
        "https://www.abc.es/rss/feeds/abc_economia.xml",
        "https://www.abc.es/rss/feeds/abc_internacional.xml",
        "https://www.abc.es/rss/feeds/abc_opinion.xml",
    ],
    "La Vanguardia": [
        "https://www.lavanguardia.com/rss/home.xml",
    ],
    "El Confidencial": [
        "https://rss.elconfidencial.com/espana/",
        "https://rss.elconfidencial.com/economia/",
        "https://rss.elconfidencial.com/mundo/",
        "https://rss.elconfidencial.com/sociedad/",
    ],
    "La Razón": [
        "https://www.larazon.es/rss/espana.xml",
        "https://www.larazon.es/rss/economia.xml",
        "https://www.larazon.es/rss/internacional.xml",
        "https://www.larazon.es/rss/sociedad.xml",
        "https://www.larazon.es/rss/opinion.xml",
    ],
    "elDiario.es": [
        "https://www.eldiario.es/rss/",
    ],
    "InfoLibre": [
        "https://www.infolibre.es/rss/",
    ],
    "OK Diario": [
        "https://okdiario.com/feed",
    ],
    "20 Minutos": [
        "https://www.20minutos.es/rss/",
    ],
}

SPANISH_POLITICAL_ENTITIES: list[str] = [
    "PP", "Partido Popular",
    "PSOE", "Partido Socialista",
    "Vox",
    "Sumar",
    "Podemos",
    "ERC", "Esquerra Republicana",
    "Junts",
    "PNV",
    "Bildu", "EH Bildu",
    "Ciudadanos",
    "BNG",
    "Coalición Canaria",
    "Pedro Sánchez", "Sánchez",
    "Alberto Núñez Feijóo", "Feijóo",
    "Santiago Abascal", "Abascal",
    "Yolanda Díaz",
    "Gobierno", "Moncloa",
    "Rey", "Felipe VI",
]

PARTY_CANONICAL: dict[str, str] = {
    "Partido Popular": "PP",
    "Partido Socialista": "PSOE",
    "Esquerra Republicana": "ERC",
    "EH Bildu": "Bildu",
    "Pedro Sánchez": "PSOE",
    "Sánchez": "PSOE",
    "Alberto Núñez Feijóo": "PP",
    "Feijóo": "PP",
    "Santiago Abascal": "Vox",
    "Abascal": "Vox",
    "Yolanda Díaz": "Sumar",
    "Moncloa": "Gobierno",
}
