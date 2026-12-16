# FastAPI RAG backend (William, the cashier chatbot).
# Layout mirrors the repo so config.py's default DATA_DIR (<root>/src/rag/data) resolves unchanged.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    HOME=/tmp

WORKDIR /srv
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY backend/app backend/app
COPY src/rag/data src/rag/data

RUN useradd --uid 10001 --no-create-home --shell /usr/sbin/nologin app
USER app
WORKDIR /srv/backend

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2", "--no-server-header"]
