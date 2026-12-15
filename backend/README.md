# Pro-Vision CCTV Cashier RAG Backend API

**FastAPI + LangChain** backend powering the 3D cashier chatbot (**William**) in the Pro-Vision CCTV 3D Showroom using **LLM Tool Calling** (`ChatGroq`), **Google Gemini Embeddings** (`gemini-embedding-001`), **Pinecone Serverless**, and **BM25**.

---

## Prerequisites

- **Python 3.11+**
- Free API keys from:
  - **Groq** (`GROQ_API_KEY`): https://console.groq.com/keys
  - **Google AI Studio / Gemini** (`GEMINI_API_KEY`): https://aistudio.google.com/apikey
  - **Pinecone** (`PINECONE_API_KEY`): https://app.pinecone.io/

---

## 1. Configure Environment Variables (`.env`)

Navigate to `backend/` and copy `.env.example` to `.env`:

**Linux / macOS / Git Bash:**
```bash
cd backend
cp .env.example .env
```

**Windows (PowerShell / CMD):**
```powershell
cd backend
copy .env.example .env
```

Open `backend/.env` and fill in your API keys and Pinecone index name:

```env
GROQ_API_KEY=gsk_your_groq_key_here
GEMINI_API_KEY=AIza_your_gemini_key_here
PINECONE_API_KEY=pcsk_your_pinecone_key_here
PINECONE_INDEX_NAME=pro-viz
PINECONE_NAMESPACE=showroom
EMBEDDING_MODEL=models/gemini-embedding-001
EMBEDDING_DIM=768
GROQ_MODEL=openai/gpt-oss-120b
GROQ_FALLBACK_MODEL=openai/gpt-oss-20b
CORS_ORIGINS=http://localhost:5173
```

---

## 2. Create a Virtual Environment & Install Dependencies

**Linux / macOS:**
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r ../requirements.txt
```

**Windows (PowerShell):**
```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r ../requirements.txt
```

**Windows (CMD / Conda):**
```cmd
pip install -r ../requirements.txt
```

---

## 3. Create the Pinecone Index (One-Time Setup)

The Pinecone index **must be a standard Dense Vector index (without a Document Schema)** so it is compatible with `langchain-pinecone` (Vectors API). The safest way is to create it directly with the Pinecone SDK:

```bash
python -c "from app.config import settings; from pinecone import Pinecone, ServerlessSpec; pc = Pinecone(api_key=settings.PINECONE_API_KEY); pc.create_index(name=settings.PINECONE_INDEX_NAME, dimension=settings.EMBEDDING_DIM, metric='cosine', spec=ServerlessSpec(cloud='aws', region='us-east-1')); print('Index created:', settings.PINECONE_INDEX_NAME)"
```

*(Skip this step if a standard `768`-dimension `cosine` dense index already exists.)*

---

## 4. Ingest the Knowledge Base into Pinecone

Run once to embed and upsert all documents from `../src/rag/data/` (64 chunks) into Pinecone. Re-run whenever CSV or Markdown files in `src/rag/data/` are updated:

```bash
python -m app.ingest
```

---

## 5. Run the FastAPI Server

```bash
cd backend/
python -m app.main
```

The API will be available at **`http://127.0.0.1:8000`**.

- **Interactive Swagger UI:** `http://127.0.0.1:8000/docs`
- **Health check:** `http://127.0.0.1:8000/health`

---

## 6. Test the API

### Health check
```bash
curl http://127.0.0.1:8000/health
```
Expected response:
```json
{"status": "ok", "documents": 64, "products": 31}
```

### Send a chat message
```bash
curl -X POST http://127.0.0.1:8000/api/chat \
  -H "Content-Type: application/json" \
  -d "{\"message\": \"Produk paling murah apa?\", \"history\": []}"
```

### Connect to the 3D Showroom Frontend
1. Keep the backend server running on port `8000`.
2. In a separate terminal from the repository root, start Vite:
   ```bash
   npm run dev
   ```
3. By default, the frontend connects to `http://127.0.0.1:8000`. To point to a different backend URL, set `VITE_API_URL` in the root `.env` file.

---

## Troubleshooting

- **Groq `404 model_not_found`:** List the models currently enabled for your Groq API key:
  ```bash
  python -c "from app.config import settings; from groq import Groq; print('\n'.join(m.id for m in Groq(api_key=settings.GROQ_API_KEY).models.list().data))"
  ```
  Update `GROQ_MODEL` and `GROQ_FALLBACK_MODEL` in `backend/.env`, then restart `uvicorn`.
- **Pinecone `400 This index has a document schema`:** The index was created with a Document Schema in the Pinecone Console. Delete it, recreate a standard dense index using **Step 3**, and re-run `python -m app.ingest`.
- **Browser CORS error:** Make sure your frontend origin (e.g., `http://localhost:5173`) is included in `CORS_ORIGINS` in `backend/.env`.
