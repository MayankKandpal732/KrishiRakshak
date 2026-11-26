"""Chat feature package for KrishiRakshak."""

__all__ = ["chat_router"]


def __getattr__(name: str):
    if name == "chat_router":
        from .router import router as chat_router
        return chat_router
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
