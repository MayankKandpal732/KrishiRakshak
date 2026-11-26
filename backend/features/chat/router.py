from typing import List, Optional
from fastapi import APIRouter
from pydantic import BaseModel, Field

from backend.features.chat.service import ChatService

router = APIRouter()
chat_service = ChatService()


class ChatHistoryItem(BaseModel):
    role: str
    content: str


class ChatContext(BaseModel):
    page: Optional[str] = None
    state: Optional[str] = None
    district: Optional[str] = None


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1)
    history: Optional[List[ChatHistoryItem]] = Field(default_factory=list)
    language: Optional[str] = "en"
    context: Optional[ChatContext] = None


class RouteLink(BaseModel):
    label: str
    route: str


class ChatResponse(BaseModel):
    reply: str
    links: List[RouteLink] = Field(default_factory=list)
    intent: Optional[str] = None
    confidence: Optional[float] = None


@router.post("", response_model=ChatResponse)
async def handle_chat(req: ChatRequest):
    raw_history = [{"role": h.role, "content": h.content} for h in req.history] if req.history else []
    raw_context = req.context.model_dump() if req.context else {}

    result = await chat_service.chat(
        message=req.message,
        history=raw_history,
        language=req.language or "en",
        context=raw_context,
    )

    return ChatResponse(
        reply=result.get("reply", ""),
        links=[RouteLink(label=l["label"], route=l["route"]) for l in result.get("links", [])],
        intent=result.get("intent"),
        confidence=result.get("confidence"),
    )
