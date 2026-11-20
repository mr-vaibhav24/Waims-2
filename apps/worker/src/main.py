from fastapi import FastAPI
from src.security import install_security, docs_kwargs
from src.routes.health import router as health_router
from src.routes.jobs import router as jobs_router
from src.routes.ai import router as ai_router
from src.routes.tts import router as tts_router
from src.routes.similarity import router as similarity_router
from src.routes.translation import router as translation_router
from src.routes.importer import router as importer_router
from src.routes.grammar import router as grammar_router
from src.routes.pagination import router as pagination_router
from src.routes.qrate import router as qrate_router
from src.routes.handwriting import router as handwriting_router
from src.routes.audio_pipeline import router as audio_pipeline_router
from src.routes.alignment import router as alignment_router
from src.routes.watermark import router as watermark_router
from src.routes.rag import router as rag_router
from src.routes.assistant import router as assistant_router
from src.routes.recommendations import router as recommendations_router
from src.routes.crossref import router as crossref_router
from src.routes.distribution import router as distribution_router
from src.routes.redirects import router as redirects_router
from src.routes.dpdp import router as dpdp_router
from src.routes.print_pipeline import router as print_pipeline_router
try:
    from src.routes.dictation import router as dictation_router
except ImportError:
    dictation_router = None

app = FastAPI(
    title="WAIMS 2.0 AI & Content Worker",
    version="0.1.0",
    description="Microservice for Qrate assessments, LLM gateway, document rendering, and content pipelines.",
    **docs_kwargs(),
)

install_security(app)

app.include_router(health_router)
app.include_router(jobs_router)
app.include_router(ai_router)
app.include_router(ai_router, prefix="/api/worker")
app.include_router(tts_router)
app.include_router(similarity_router)
app.include_router(translation_router)
app.include_router(importer_router)
app.include_router(grammar_router)
app.include_router(pagination_router)
app.include_router(qrate_router)
app.include_router(handwriting_router)
app.include_router(audio_pipeline_router)
app.include_router(alignment_router)
app.include_router(watermark_router)
app.include_router(rag_router)
app.include_router(assistant_router)
app.include_router(recommendations_router)
app.include_router(crossref_router)
app.include_router(distribution_router)
app.include_router(redirects_router)
app.include_router(dpdp_router)
app.include_router(print_pipeline_router)
if dictation_router is not None:  # dictation lives on ticket-p2-t31 until merged
    app.include_router(dictation_router)


@app.get("/")
async def root():
    return {
        "service": "WAIMS 2.0 Worker",
        "docs": "/docs",
        "health": "/health"
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("src.main:app", host="127.0.0.1", port=8000, reload=True)

