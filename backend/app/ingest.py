from langchain_google_genai import GoogleGenerativeAIEmbeddings
from langchain_pinecone import PineconeVectorStore
from pinecone import Pinecone

from app.config import settings
from app.documents import load_all_documents


def run_ingest():
    documents, product_ids = load_all_documents(settings.DATA_DIR)
    print(f"Loaded {len(documents)} chunks ({len(product_ids)} products) from {settings.DATA_DIR}")

    embeddings = GoogleGenerativeAIEmbeddings(
        model=settings.EMBEDDING_MODEL,
        google_api_key=settings.GEMINI_API_KEY,
        output_dimensionality=settings.EMBEDDING_DIM,
    )

    pinecone_client = Pinecone(api_key=settings.PINECONE_API_KEY)
    index = pinecone_client.Index(settings.PINECONE_INDEX_NAME)
    vectorstore = PineconeVectorStore(
        index=index,
        embedding=embeddings,
        namespace=settings.PINECONE_NAMESPACE,
    )

    chunk_ids = [str(document.metadata["chunk_id"]) for document in documents]
    vectorstore.add_documents(documents=documents, ids=chunk_ids)
    print(
        f"Upserted {len(documents)} vectors (dim={settings.EMBEDDING_DIM}) "
        f"into Pinecone index '{settings.PINECONE_INDEX_NAME}' (namespace='{settings.PINECONE_NAMESPACE}')."
    )


if __name__ == "__main__":
    run_ingest()
