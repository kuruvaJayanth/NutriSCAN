"""Fast Vision AI Layer: Single-Food & Multi-Item Plate (Thali) Recognition."""

from __future__ import annotations

import base64
import io
import json
import os
import re
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from PIL import Image
from pydantic import BaseModel, Field

from seed_data import SEED_FOODS

BASE_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BASE_DIR.parent

load_dotenv(BASE_DIR / ".env", override=False)
load_dotenv(PROJECT_ROOT / ".env", override=False)

_GENAI_CLIENT: Any = None
DEFAULT_GROQ_VISION_MODEL = "qwen/qwen3.8-27b"
GROQ_CHAT_COMPLETIONS_URL = "https://api.groq.com/openai/v1/chat/completions"


class SinglePrediction(BaseModel):
    name: str
    confidence: float


class SingleFoodResponse(BaseModel):
    predictions: list[SinglePrediction]


class PlateItem(BaseModel):
    name: str = Field(description="Standard food name, e.g., 'Whole wheat roti', 'Dal', 'White rice, cooked'")
    estimated_grams: float = Field(description="Estimated serving weight in grams on the plate")
    confidence: float = Field(description="Confidence score between 0.0 and 1.0")


class PlateScanResponse(BaseModel):
    plate_summary: str = Field(description="Short title of the meal, e.g., 'Indian Veg Thali'")
    items: list[PlateItem] = Field(description="All distinct food items visible on the plate (up to 8)")


def _is_location_blocked(err: Exception | str) -> bool:
    msg = str(err)
    return "FAILED_PRECONDITION" in msg or "User location is not supported" in msg


def _get_genai_client():
    global _GENAI_CLIENT
    if _GENAI_CLIENT is None:
        from google import genai

        api_key = (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip()
        if not api_key:
            raise RuntimeError("GEMINI_API_KEY is not configured in backend/.env.")
        _GENAI_CLIENT = genai.Client(api_key=api_key, http_options={"timeout": 15000})
    return _GENAI_CLIENT


def _fast_prepare_image(image_bytes: bytes, max_dim: int = 640) -> tuple[bytes, str]:
    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    img.thumbnail((max_dim, max_dim), Image.Resampling.BILINEAR)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=82, optimize=False)
    return buf.getvalue(), "image/jpeg"


def _candidate_models() -> list[str]:
    preferred = os.getenv("GEMINI_VISION_MODEL", "").strip()
    models = [
        m
        for m in [
            preferred,
            "gemini-3.5-flash-lite",
            "gemini-3.8-flash",
            "gemini-4-hydrogen",
        ]
        if m
    ]
    return list(dict.fromkeys(models))


def _groq_vision_models() -> list[str]:
    preferred = (os.getenv("GROQ_VISION_MODEL") or os.getenv("GROQ_MODEL") or "").strip()
    models = [m for m in [preferred, DEFAULT_GROQ_VISION_MODEL] if m]
    return list(dict.fromkeys(models))


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    text = (raw_text or "").strip()
    if not text:
        return {}
    fenced = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", text, re.IGNORECASE)
    if fenced:
        text = fenced.group(1).strip()
    try:
        parsed = json.loads(text)
        return parsed if isinstance(parsed, dict) else {}
    except json.JSONDecodeError:
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end != -1 and end > start:
            parsed = json.loads(text[start : end + 1])
            return parsed if isinstance(parsed, dict) else {}
        raise


def _predict_with_groq_vision(
    clean_bytes: bytes,
    clean_mime: str,
    prompt: str,
    schema_cls: type[BaseModel],
    max_tokens: int = 250,
) -> tuple[BaseModel, str]:
    api_key = (os.getenv("GROQ_API_KEY") or "").strip()
    if not api_key:
        raise RuntimeError("GROQ_API_KEY is not configured for vision fallback.")

    b64_data = base64.b64encode(clean_bytes).decode("ascii")
    data_url = f"data:{clean_mime};base64,{b64_data}"

    last_err: Exception | None = None
    for model_name in _groq_vision_models():
        payload = {
            "model": model_name,
            "temperature": 0.0,
            "max_tokens": max_tokens,
            "response_format": {"type": "json_object"},
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": prompt},
                        {"type": "image_url", "image_url": {"url": data_url}},
                    ],
                }
            ],
        }
        req = urllib.request.Request(
            GROQ_CHAT_COMPLETIONS_URL,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
                "User-Agent": "NutriSCAN/1.0",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                body = json.loads(resp.read().decode("utf-8"))
            content = (
                body.get("choices", [{}])[0]
                .get("message", {})
                .get("content", "")
            )
            obj = _extract_json_object(content)
            return schema_cls.model_validate(obj), model_name
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")
            last_err = RuntimeError(f"Groq HTTP {exc.code}: {detail}")
            print(f"GROQ_VISION_MODEL_ERROR [{model_name}]: {last_err!r}", flush=True)
        except Exception as exc:
            last_err = exc
            print(f"GROQ_VISION_MODEL_ERROR [{model_name}]: {exc!r}", flush=True)

    raise RuntimeError(f"Groq Vision fallback error: {last_err}")


def _predict_with_gemini_fast(image_bytes: bytes) -> tuple[list[dict[str, Any]], str]:
    from google.genai import types

    client = _get_genai_client()
    clean_bytes, clean_mime = _fast_prepare_image(image_bytes, max_dim=512)

    prompt = (
        "Identify the primary food in this photo for nutrition lookup. "
        "Include cooked/raw state if clear (e.g., 'Chicken Biryani', 'Masala Dosa', 'Boiled egg', 'Banana'). "
        "Return top 3 candidate matches sorted by confidence as JSON matching schema "
        "{'predictions': [{'name': str, 'confidence': float}]}."
    )

    last_err: Exception | None = None
    location_blocked = False
    candidates = _candidate_models()
    for idx, model_name in enumerate(candidates):
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=[types.Part.from_bytes(data=clean_bytes, mime_type=clean_mime), prompt],
                config=types.GenerateContentConfig(
                    temperature=0.0,
                    max_output_tokens=180,
                    response_mime_type="application/json",
                    response_schema=SingleFoodResponse,
                ),
            )
            parsed = SingleFoodResponse.model_validate_json(response.text or "{}")
            cleaned = [
                {"name": p.name.strip(), "confidence": round(max(0.0, min(1.0, p.confidence)), 4)}
                for p in parsed.predictions[:3]
                if p.name.strip()
            ]
            if cleaned:
                return cleaned, f"gemini_vision:{model_name}"
        except Exception as exc:
            last_err = exc
            print(f"GEMINI_VISION_MODEL_ERROR [{model_name}]: {exc!r}", flush=True)
            if _is_location_blocked(exc):
                location_blocked = True
                break
            if idx < len(candidates) - 1:
                time.sleep(0.4)
            continue

    if location_blocked or (last_err and _is_location_blocked(last_err)):
        parsed_groq, groq_model = _predict_with_groq_vision(
            clean_bytes=clean_bytes,
            clean_mime=clean_mime,
            prompt=prompt,
            schema_cls=SingleFoodResponse,
            max_tokens=220,
        )
        cleaned_groq = [
            {"name": p.name.strip(), "confidence": round(max(0.0, min(1.0, p.confidence)), 4)}
            for p in parsed_groq.predictions[:3]
            if p.name.strip()
        ]
        if cleaned_groq:
            return cleaned_groq, f"groq_vision:{groq_model}"

    raise RuntimeError(f"Gemini Vision error: {last_err}")


def identify_plate_items(image_bytes: bytes) -> dict[str, Any]:
    """Detect ALL distinct food items on a multi-item plate (such as a Thali or platter)."""
    if not image_bytes:
        raise ValueError("Uploaded image is empty.")

    from google.genai import types

    client = _get_genai_client()
    clean_bytes, clean_mime = _fast_prepare_image(image_bytes, max_dim=640)

    prompt = (
        "Analyze this meal plate (e.g., Indian thali, combo meal, buffet plate, or platter). "
        "List EVERY distinct food item visible on the plate separately (such as roti/chapati, rice, dal, "
        "sabzi/curry, paneer, curd/yogurt, salad, papad, sweet, etc.). "
        "Estimate each item's visible serving weight in grams (e.g., 1 roti = 35g, 1 bowl dal = 150g, 1 cup rice = 150g). "
        "Return between 2 and 8 distinct items as JSON matching "
        "{'plate_summary': str, 'items': [{'name': str, 'estimated_grams': float, 'confidence': float}]}."
    )

    last_err: Exception | None = None
    location_blocked = False
    candidates = _candidate_models()
    for idx, model_name in enumerate(candidates):
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=[types.Part.from_bytes(data=clean_bytes, mime_type=clean_mime), prompt],
                config=types.GenerateContentConfig(
                    temperature=0.1,
                    max_output_tokens=450,
                    response_mime_type="application/json",
                    response_schema=PlateScanResponse,
                ),
            )
            parsed = PlateScanResponse.model_validate_json(response.text or "{}")
            items = [
                {
                    "name": it.name.strip(),
                    "grams": max(10.0, round(float(it.estimated_grams), 0)),
                    "confidence": round(max(0.0, min(1.0, it.confidence)), 4),
                }
                for it in parsed.items[:8]
                if it.name.strip()
            ]
            if items:
                return {
                    "provider": f"gemini_vision:{model_name}",
                    "plate_summary": parsed.plate_summary or "Detected Meal Plate",
                    "items": items,
                }
        except Exception as exc:
            last_err = exc
            print(f"GEMINI_PLATE_MODEL_ERROR [{model_name}]: {exc!r}", flush=True)
            if _is_location_blocked(exc):
                location_blocked = True
                break
            if idx < len(candidates) - 1:
                time.sleep(0.6)
            continue

    if location_blocked or (last_err and _is_location_blocked(last_err)):
        parsed_groq, groq_model = _predict_with_groq_vision(
            clean_bytes=clean_bytes,
            clean_mime=clean_mime,
            prompt=prompt,
            schema_cls=PlateScanResponse,
            max_tokens=500,
        )
        items_groq = [
            {
                "name": it.name.strip(),
                "grams": max(10.0, round(float(it.estimated_grams), 0)),
                "confidence": round(max(0.0, min(1.0, it.confidence)), 4),
            }
            for it in parsed_groq.items[:8]
            if it.name.strip()
        ]
        if items_groq:
            return {
                "provider": f"groq_vision:{groq_model}",
                "plate_summary": parsed_groq.plate_summary or "Detected Meal Plate",
                "items": items_groq,
            }

    raise RuntimeError(
        "The Vision AI server is temporarily busy (503). Please click 'Scan Full Thali / Plate' again in a moment."
    )


def _get_clip_resources():
    return None


def _heuristic_offline_fallback(image_bytes: bytes, filename: str | None) -> list[dict[str, Any]]:
    fname = (filename or "").lower()
    tokens = set(re.findall(r"[a-z]+", fname))
    matched: list[dict[str, Any]] = []
    for item in SEED_FOODS:
        hay_tokens = set(re.findall(r"[a-z]+", f"{item['name']} {item.get('aliases', '')}".lower()))
        if tokens.intersection(hay_tokens) - {"jpg", "jpeg", "png", "webp", "image", "food", "img"}:
            matched.append({"name": item["name"], "confidence": 0.78})
        if len(matched) >= 3:
            break
    if matched:
        return matched[:3]
    return [
        {"name": "Quinoa, cooked", "confidence": 0.52},
        {"name": "Rolled oats", "confidence": 0.28},
        {"name": "Chickpeas (Garbanzo beans), cooked", "confidence": 0.20},
    ]


def identify_food_image(
    image_bytes: bytes,
    filename: str | None = None,
    mime_type: str = "image/jpeg",
) -> dict[str, Any]:
    if not image_bytes:
        raise ValueError("Uploaded image is empty.")
    try:
        preds, provider_label = _predict_with_gemini_fast(image_bytes)
        model_display = provider_label.split(":", 1)[1] if ":" in provider_label else provider_label
        return {
            "provider": provider_label,
            "predictions": preds,
            "note": f"Fast scan via {model_display}.",
        }
    except Exception as exc:
        print(f"GEMINI_VISION_FAILED: {exc!r}", flush=True)
        preds = _heuristic_offline_fallback(image_bytes, filename)
        return {
            "provider": "offline_fallback",
            "predictions": preds,
            "note": f"Fallback mode ({exc}). Confirm or edit the food name before comparing.",
        }