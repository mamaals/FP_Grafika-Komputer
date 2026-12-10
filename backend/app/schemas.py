from typing import Literal
from pydantic import BaseModel, Field


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=1500)


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)
    history: list[ChatMessage] = Field(default_factory=list, max_length=10)


class LLMStructuredReply(BaseModel):
    answer: str = Field(
        description="Jawaban ramah, ringkas, dan akurat dalam bahasa Indonesia berdasarkan konteks yang diberikan."
    )
    recommended_product_ids: list[str] = Field(
        default_factory=list,
        description="Daftar ID produk persis seperti tertulis di konteks (maksimal 4 ID) jika merekomendasikan kamera.",
    )


class ChatResponse(BaseModel):
    answer: str
    recommended_product_ids: list[str] = Field(default_factory=list)
    sources: list[str] = Field(default_factory=list)
    fallback: bool = False
