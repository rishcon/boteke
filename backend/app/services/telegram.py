import httpx


async def _post(token: str, method: str, payload: dict) -> None:
    async with httpx.AsyncClient() as client:
        await client.post(f"https://api.telegram.org/bot{token}/{method}", json=payload)


async def send_message(token: str, chat_id: int, text: str, reply_markup: dict | None = None) -> None:
    payload = {"chat_id": chat_id, "text": text or " ", "parse_mode": "HTML"}
    if reply_markup:
        payload["reply_markup"] = reply_markup
    await _post(token, "sendMessage", payload)


async def send_photo(token: str, chat_id: int, photo: str, caption: str | None = None, reply_markup: dict | None = None) -> None:
    payload = {"chat_id": chat_id, "photo": photo, "parse_mode": "HTML"}
    if caption:
        payload["caption"] = caption
    if reply_markup:
        payload["reply_markup"] = reply_markup
    await _post(token, "sendPhoto", payload)


async def send_document(token: str, chat_id: int, document: str, caption: str | None = None) -> None:
    payload = {"chat_id": chat_id, "document": document, "parse_mode": "HTML"}
    if caption:
        payload["caption"] = caption
    await _post(token, "sendDocument", payload)


async def answer_callback(token: str, callback_query_id: str) -> None:
    await _post(token, "answerCallbackQuery", {"callback_query_id": callback_query_id})
