class ChatError(Exception):
    code = "server_error"
    status_code = 500
    detail = "Server error."

    def __init__(self, detail: str | None = None) -> None:
        self.detail = detail if detail is not None else type(self).detail
        super().__init__(self.detail)


class NotMemberError(ChatError):
    code = "forbidden"
    status_code = 403


class ValidationChatError(ChatError):
    code = "validation_error"
    status_code = 400


class RateLimitedError(ChatError):
    code = "rate_limited"
    status_code = 429


class UnauthorizedChatError(ChatError):
    code = "unauthorized"
    status_code = 401
