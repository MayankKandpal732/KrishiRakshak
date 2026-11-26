from typing import Any, Dict, List, Optional
from backend.features.chat.pipeline import LocalChatPipeline


class ChatService:
    def __init__(self) -> None:
        self.pipeline = LocalChatPipeline()

    async def chat(
        self,
        message: str,
        history: Optional[List[Dict[str, str]]] = None,
        language: str = "en",
        context: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        if not message or not message.strip():
            return {"reply": "Please provide a query.", "links": []}

        return self.pipeline.run(
            message=message,
            language=language or "en",
            context=context,
        )
