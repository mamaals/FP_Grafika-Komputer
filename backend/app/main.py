from functools import lru_cache
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.rag import CashierRAGService
from app.schemas import ChatRequest, ChatResponse
import uvicorn

app = FastAPI(title="Pro-Vision CCTV Cashier API", version="1.0.0")

allowed_origins = [origin.strip() for origin in settings.CORS_ORIGINS.split(",") if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins or ["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@lru_cache(maxsize=1)
def get_rag_service():
    return CashierRAGService()


@app.get("/health")
def health():
    service = get_rag_service()
    return {
        "status": "ok",
        "documents": len(service.documents),
        "products": len(service.valid_product_ids),
    }


@app.post("/api/chat", response_model=ChatResponse)
def chat_with_cashier(request: ChatRequest):
    service = get_rag_service()
    return service.chat(request.message, request.history)

if __name__ == "__main__":
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)
