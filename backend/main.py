"""FastAPI entrypoint for NutriSCAN — Smart Nutrient Intelligence."""

from __future__ import annotations

import json
import os
import threading
import urllib.error
import urllib.request
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, AsyncIterator, Literal

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env", override=False)
load_dotenv(BASE_DIR.parent / ".env", override=False)

from guardrail import DISCLAIMER_TEXT, check_clinical_guardrail
from ingest_usda import fetch_usda_foods
from llm_service import (
    _extract_portion_and_state,
    generate_explanation,
    parse_comparison_query,
)
from math_engine import FOCUS_LENS_CONFIG, NUTRIENT_SPECS, compute_comparison
from nhanes_benchmarks import (
    NHANES_SOURCE_NAME,
    NHANES_SOURCE_URL,
    ensure_nhanes_loaded,
    get_nhanes_benchmark,
)
from profile_processor import process_user_profile
from rag_store import get_store
from rules_engine import run_rules_engine
from vision import _get_clip_resources, identify_food_image, identify_plate_items


def _warmup_clip_bg() -> None:
    try:
        _get_clip_resources()
    except Exception:
        pass


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    get_store()
    if not os.getenv("PYTEST_CURRENT_TEST"):
        threading.Thread(target=_warmup_clip_bg, daemon=True).start()
    yield


app = FastAPI(
    title="NutriSCAN — Smart Nutrient Intelligence",
    description=(
        "Multi-food & full-plate nutrient comparison API combining Vision AI, "
        "User Profile Processing (BMI + NHANES Cohort), SQLite + ChromaDB RAG, "
        "Nutrition Reference Rules Engine, and an interactive RAG-grounded AI Agent."
    ),
    version="1.5.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class UserProfileInput(BaseModel):
    age: int = Field(default=25, ge=18, le=90)
    height_cm: float = Field(default=170.0, gt=50, le=260)
    weight_kg: float = Field(default=68.0, gt=20, le=350)
    activity_level: Literal["low", "sedentary", "moderate", "moderate_low", "active"] = "active"
    health_contexts: list[str] = Field(default_factory=lambda: ["general_wellness"])
    goal: Literal[
        "balanced",
        "higher_protein",
        "higher_fiber_lower_sugar",
        "lower_sodium",
        "lower_calorie_density",
    ] = "balanced"


class ContextFilter(BaseModel):
    age_group: Literal["all_adults", "18-39", "40-59", "60+"] = "all_adults"
    activity_level: Literal["all", "active", "moderate_low"] = "all"
    focus_lens: Literal[
        "balanced",
        "protein_energy",
        "carb_fiber",
        "sodium_potassium",
        "iron_calcium",
    ] = "balanced"
    bmi_range: Literal["all", "<18.5", "18.5-24.9", "25.0-29.9", "30+"] = "all"


class CompareRequest(BaseModel):
    query: str | None = Field(
        default=None,
        description='Free-text comparison query, e.g. "Compare 150g cooked quinoa vs 100g rolled oats".',
    )
    food_a: str | None = Field(default=None, description="Explicit Food A name (text or confirmed from image).")
    grams_a: float = Field(default=100.0, gt=0, description="Portion weight in grams for Food A.")
    state_a: str | None = Field(default=None, description="Optional state preference (raw/cooked) for Food A.")
    food_b: str | None = Field(default=None, description="Explicit Food B name (text or confirmed from image).")
    grams_b: float = Field(default=100.0, gt=0, description="Portion weight in grams for Food B.")
    state_b: str | None = Field(default=None, description="Optional state preference (raw/cooked) for Food B.")
    user_profile: UserProfileInput | None = Field(
        default=None,
        description="Full user profile for BMI calculation, NHANES cohort mapping, and rules prioritization.",
    )
    context_filter: ContextFilter | None = Field(
        default=None,
        description="Optional legacy age/activity lens filter.",
    )


class MultiFoodItemInput(BaseModel):
    name: str = Field(..., min_length=1, description="Food name (from text or Vision AI).")
    grams: float = Field(default=100.0, gt=0, description="Portion size in grams.")
    state: str | None = Field(default=None, description="Optional raw/cooked preference.")


class MultiCompareRequest(BaseModel):
    foods: list[MultiFoodItemInput] = Field(..., min_length=2, max_length=8)
    user_profile: UserProfileInput | None = None


class AgentMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class AgentChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    history: list[AgentMessage] = Field(default_factory=list)
    user_profile: UserProfileInput | None = None
    active_comparison_context: dict[str, Any] | None = None


def _profile_from_legacy_filter(ctx: ContextFilter) -> dict[str, Any]:
    age_map = {"all_adults": 35, "18-39": 25, "40-59": 48, "60+": 65}
    lens_to_ctx = {
        "balanced": "general_wellness",
        "protein_energy": "fitness_gym",
        "carb_fiber": "blood_sugar_awareness",
        "sodium_potassium": "blood_pressure_awareness",
        "iron_calcium": "micronutrient_focus",
    }
    lens_to_goal = {
        "balanced": "balanced",
        "protein_energy": "higher_protein",
        "carb_fiber": "higher_fiber_lower_sugar",
        "sodium_potassium": "lower_sodium",
        "iron_calcium": "balanced",
    }
    return {
        "age": age_map.get(ctx.age_group, 30),
        "height_cm": 170.0,
        "weight_kg": 68.0,
        "activity_level": ctx.activity_level,
        "health_contexts": [lens_to_ctx.get(ctx.focus_lens, "general_wellness")],
        "goal": lens_to_goal.get(ctx.focus_lens, "balanced"),
        "_from_user_profile": False,
    }


def _preserve_user_food_label(rec: dict[str, Any], requested_label: str) -> dict[str, Any]:
    """Keep the exact food name detected/entered by the user (e.g. 'Chole Bhature')
    instead of replacing it with an internal database substitute name."""
    clean_req = requested_label.strip()
    if not clean_req:
        return rec
    db_name = str(rec.get("name", "")).strip()
    if db_name and db_name.lower() != clean_req.lower():
        rec["matched_db_name"] = db_name
        display_name = clean_req[0].upper() + clean_req[1:] if len(clean_req) > 1 else clean_req.upper()
        rec["name"] = display_name
    return rec


def _resolve_with_usda_fallback(store: Any, food_query: str, state_pref: str | None) -> dict[str, Any]:
    try:
        rec = store.resolve_food(food_query, preferred_state=state_pref)
        return _preserve_user_food_label(rec, food_query)
    except LookupError as original_exc:
        try:
            live_records = fetch_usda_foods([food_query], page_size=1, timeout=6)
        except Exception:
            live_records = []
        if live_records:
            store.upsert_foods(live_records)
            rec = store.resolve_food(food_query, preferred_state=state_pref)
            return _preserve_user_food_label(rec, food_query)
        raise original_exc


def _is_gemini_location_blocked(err: Exception | str) -> bool:
    msg = str(err)
    return "FAILED_PRECONDITION" in msg or "User location is not supported" in msg


def _call_groq_agent(
    system_prompt: str,
    context_blob: str,
    history: list[AgentMessage],
    user_message: str,
) -> tuple[str, str]:
    groq_key = (os.getenv("GROQ_API_KEY") or "").strip()
    if not groq_key:
        raise RuntimeError("GROQ_API_KEY is not configured.")

    groq_model = (
        os.getenv("GROQ_AGENT_MODEL")
        or os.getenv("GROQ_MODEL")
        or "openai/gpt-oss-120b"
    ).strip()

    groq_messages: list[dict[str, str]] = [
        {"role": "system", "content": system_prompt},
        {"role": "system", "content": f"GROUNDING CONTEXT:\n{context_blob}"},
    ]
    for turn in history[-6:]:
        role = "assistant" if turn.role == "assistant" else "user"
        groq_messages.append({"role": role, "content": turn.content})
    groq_messages.append({"role": "user", "content": user_message})

    payload = {
        "model": groq_model,
        "temperature": 0.3,
        "max_tokens": 700,
        "messages": groq_messages,
    }
    req_obj = urllib.request.Request(
        "https://api.groq.com/openai/v1/chat/completions",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {groq_key}",
            "Content-Type": "application/json",
            "User-Agent": "NutriSCAN/1.0",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req_obj, timeout=20) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Groq HTTP {exc.code}: {detail}") from exc

    reply_text = (
        body.get("choices", [{}])[0]
        .get("message", {})
        .get("content", "")
        .strip()
    )
    if not reply_text:
        raise RuntimeError("Groq Agent returned an empty response.")
    return reply_text, f"groq:{groq_model}"


@app.get("/api/health")
def health() -> dict[str, Any]:
    store = get_store()
    nhanes = get_nhanes_benchmark(db_path=store.db_path)
    return {
        "status": "ok",
        "food_count": store.count_foods(),
        "nhanes_data_origin": nhanes.get("data_origin"),
        "gemini_configured": bool(os.getenv("GEMINI_API_KEY", "").strip()),
        "usda_configured": bool(os.getenv("USDA_FDC_API_KEY", "").strip()),
        "disclaimer": DISCLAIMER_TEXT,
    }


@app.get("/api/foods")
def list_foods() -> dict[str, Any]:
    store = get_store()
    return {"foods": store.list_foods()}


@app.get("/api/nhanes/benchmarks")
def get_nhanes_benchmarks(
    age_group: Literal["all_adults", "18-39", "40-59", "60+"] = "all_adults",
    activity_level: Literal["all", "active", "moderate_low"] = "all",
    bmi_range: Literal["all", "<18.5", "18.5-24.9", "25.0-29.9", "30+"] = "all",
) -> dict[str, Any]:
    store = get_store()
    ensure_nhanes_loaded(db_path=store.db_path)
    active = get_nhanes_benchmark(
        age_group=age_group,
        activity_level=activity_level,
        bmi_range=bmi_range,
        db_path=store.db_path,
    )
    cohorts = [
        get_nhanes_benchmark(
            age_group=ag,
            activity_level=activity_level,
            bmi_range="all",
            db_path=store.db_path,
        )
        for ag in ("all_adults", "18-39", "40-59", "60+")
    ]
    return {
        "source_name": NHANES_SOURCE_NAME,
        "source_url": NHANES_SOURCE_URL,
        "active_benchmark": active,
        "age_cohort_summary": cohorts,
        "focus_lenses": {k: v["label"] for k, v in FOCUS_LENS_CONFIG.items()},
        "disclaimer": DISCLAIMER_TEXT,
    }


@app.post("/api/identify-image")
async def identify_image(file: UploadFile = File(...)) -> dict[str, Any]:
    image_bytes = await file.read()
    try:
        result = identify_food_image(
            image_bytes=image_bytes,
            filename=file.filename,
            mime_type=file.content_type or "image/jpeg",
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return result


@app.post("/api/identify-plate")
async def identify_plate(file: UploadFile = File(...)) -> dict[str, Any]:
    """Scan a single image containing multiple foods (e.g., Indian Thali) and return all items."""
    image_bytes = await file.read()
    try:
        return identify_plate_items(image_bytes=image_bytes)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/api/compare")
def compare_foods(req: CompareRequest) -> dict[str, Any]:
    guardrail_text = " ".join(
        part for part in [req.query, req.food_a, req.food_b] if part and part.strip()
    )
    if not guardrail_text:
        raise HTTPException(
            status_code=400,
            detail="Provide either a free-text `query` or both `food_a` and `food_b`.",
        )

    guard = check_clinical_guardrail(guardrail_text)
    guardrail_payload = {
        "blocked": guard.blocked,
        "reason_category": guard.reason_category,
        "matched_signals": guard.matched_signals,
        "message": guard.message,
        "suggested_comparison": guard.suggested_comparison,
        "suggested_lens": guard.suggested_lens,
        "suggested_lens_label": guard.suggested_lens_label,
        "disclaimer": guard.disclaimer,
    }
    if guard.blocked:
        return {
            "status": "blocked",
            "guardrail": guardrail_payload,
            "meta": {
                "parser": "pre_retrieval_guardrail",
                "layers_executed": ["input", "clinical_guardrail"],
            },
        }

    if req.food_a and req.food_b:
        parsed_a = _extract_portion_and_state(req.food_a)
        parsed_b = _extract_portion_and_state(req.food_b)
        food_a_query = parsed_a["query"]
        food_b_query = parsed_b["query"]
        grams_a = req.grams_a if req.grams_a != 100.0 else parsed_a["grams"]
        grams_b = req.grams_b if req.grams_b != 100.0 else parsed_b["grams"]
        state_a = req.state_a or parsed_a["preferred_state"]
        state_b = req.state_b or parsed_b["preferred_state"]
        parser_used = "structured_slots"
    elif req.query:
        try:
            parsed = parse_comparison_query(req.query)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        food_a_query = parsed["food_a"]["query"]
        grams_a = parsed["food_a"]["grams"]
        state_a = parsed["food_a"]["preferred_state"]
        food_b_query = parsed["food_b"]["query"]
        grams_b = parsed["food_b"]["grams"]
        state_b = parsed["food_b"]["preferred_state"]
        parser_used = parsed.get("parser", "deterministic")
    else:
        raise HTTPException(
            status_code=400,
            detail="Please provide both Food A and Food B or a free-text comparison query.",
        )

    store = get_store()

    try:
        rec_a = _resolve_with_usda_fallback(store, food_a_query, state_a)
        rec_b = _resolve_with_usda_fallback(store, food_b_query, state_b)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    if req.user_profile is not None:
        profile_res = process_user_profile(
            req.user_profile.model_dump(),
            db_path=store.db_path,
        )
    elif req.context_filter is not None:
        ctx = req.context_filter
        profile_res = process_user_profile(
            _profile_from_legacy_filter(ctx),
            db_path=store.db_path,
            explicit_age_group=ctx.age_group,
            explicit_activity_bucket=ctx.activity_level,
            explicit_bmi_range=ctx.bmi_range,
            explicit_focus_lens=ctx.focus_lens,
        )
    else:
        profile_res = process_user_profile(
            UserProfileInput().model_dump(),
            db_path=store.db_path,
        )

    match_a_method = rec_a.pop("_match_method", "rag")
    match_a_score = rec_a.pop("_similarity_score", None)
    match_b_method = rec_b.pop("_match_method", "rag")
    match_b_score = rec_b.pop("_similarity_score", None)

    comparison = compute_comparison(
        food_a=rec_a,
        grams_a=grams_a,
        food_b=rec_b,
        grams_b=grams_b,
        nhanes_benchmark=profile_res["nhanes_benchmark"],
        focus_lens=profile_res["focus_lens"],
    )
    rules_analysis = run_rules_engine(comparison, profile_res)
    comparison["rows"] = rules_analysis["comparison_rows"]
    comparison["food_a"]["match_method"] = match_a_method
    comparison["food_a"]["similarity_score"] = match_a_score
    comparison["food_b"]["match_method"] = match_b_method
    comparison["food_b"]["similarity_score"] = match_b_score

    explanation = generate_explanation(comparison, rules_analysis=rules_analysis)

    return {
        "status": "ok",
        "guardrail": guardrail_payload,
        "comparison": comparison,
        "rules_analysis": rules_analysis,
        "explanation": explanation,
        "meta": {
            "parser": parser_used,
            "user_profile": profile_res["profile_summary"],
            "layers_executed": [
                "user_profile_input",
                "clinical_guardrail",
                "profile_processing_bmi_nhanes",
                "rag_sqlite_chromadb",
                "python_math_and_rules_engine",
                "grounded_tailored_insights",
            ],
        },
    }


@app.post("/api/compare-multi")
def compare_multiple_foods(req: MultiCompareRequest) -> dict[str, Any]:
    """Compare N (2 to 8) food items simultaneously with portion scaling & goal ranking."""
    guardrail_text = " ".join(item.name for item in req.foods if item.name.strip())
    guard = check_clinical_guardrail(guardrail_text)
    if guard.blocked:
        return {
            "status": "blocked",
            "guardrail": {
                "blocked": guard.blocked,
                "reason_category": guard.reason_category,
                "matched_signals": guard.matched_signals,
                "message": guard.message,
                "suggested_comparison": guard.suggested_comparison,
                "suggested_lens": guard.suggested_lens,
                "suggested_lens_label": guard.suggested_lens_label,
                "disclaimer": guard.disclaimer,
            },
        }

    store = get_store()
    profile_res = process_user_profile(
        (req.user_profile or UserProfileInput()).model_dump(),
        db_path=store.db_path,
    )
    nhanes_medians = profile_res["nhanes_benchmark"].get("medians", {})
    goal = (req.user_profile or UserProfileInput()).goal

    resolved_items: list[dict[str, Any]] = []
    for idx, item in enumerate(req.foods):
        parsed = _extract_portion_and_state(item.name)
        query_name = parsed["query"]
        grams = item.grams if item.grams != 100.0 else parsed["grams"]
        state_pref = item.state or parsed["preferred_state"]
        try:
            rec = _resolve_with_usda_fallback(store, query_name, state_pref)
        except LookupError as exc:
            raise HTTPException(
                status_code=404,
                detail=f"Food #{idx + 1} ('{item.name}'): {exc}",
            ) from exc

        scale = grams / 100.0
        scaled_nutrients: dict[str, float] = {}
        for spec in NUTRIENT_SPECS:
            key = spec["key"]
            raw_val = rec.get(key)
            scaled_nutrients[key] = round(float(raw_val) * scale, 2) if raw_val is not None else 0.0

        p100 = float(rec.get("protein_g") or 0.0)
        f100 = float(rec.get("fiber_g") or 0.0)
        s100 = float(rec.get("sugar_g") or 0.0)
        na100 = float(rec.get("sodium_mg") or 0.0)
        kcal100 = max(1.0, float(rec.get("energy_kcal") or 100.0))

        base_score = 50.0 + (p100 * 1.4) + (f100 * 2.2) - (s100 * 0.6) - (na100 * 0.02)
        if goal == "higher_protein":
            base_score += p100 * 1.5
        elif goal == "higher_fiber_lower_sugar":
            base_score += (f100 * 2.0) - (s100 * 1.0)
        elif goal == "lower_sodium":
            base_score -= na100 * 0.04
        elif goal == "lower_calorie_density":
            base_score += max(0.0, (250.0 - kcal100) * 0.12)

        quality_score = int(max(10, min(99, round(base_score))))

        resolved_items.append(
            {
                "slot_label": f"Food {idx + 1}",
                "food_id": rec["food_id"],
                "name": rec["name"],
                "state": rec.get("state", "standard"),
                "portion_g": grams,
                "source_name": rec.get("source_name", "Verified DB"),
                "source_url": rec.get("source_url", ""),
                "quality_score": quality_score,
                "nutrients": scaled_nutrients,
            }
        )

    ranked = sorted(resolved_items, key=lambda x: x["quality_score"], reverse=True)
    winner = ranked[0]

    matrix_rows: list[dict[str, Any]] = []
    for spec in NUTRIENT_SPECS:
        key = spec["key"]
        vals = [it["nutrients"][key] for it in resolved_items]
        max_val = max(vals) if vals else 0.0
        min_val = min(vals) if vals else 0.0
        nhanes_med = nhanes_medians.get(key)
        matrix_rows.append(
            {
                "key": key,
                "label": spec["label"],
                "unit": spec["unit"],
                "values": vals,
                "max_value": max_val,
                "min_value": min_val,
                "nhanes_median": nhanes_med,
            }
        )

    return {
        "status": "ok",
        "items": resolved_items,
        "ranked_items": ranked,
        "winner": winner,
        "matrix_rows": matrix_rows,
        "profile_summary": profile_res["profile_summary"],
        "disclaimer": DISCLAIMER_TEXT,
    }


@app.post("/api/agent/chat")
def nutrition_agent_chat(req: AgentChatRequest) -> dict[str, Any]:
    """Side AI Agent that answers nutrition, meal-swaps, and comparison questions grounded in RAG."""
    guard = check_clinical_guardrail(req.message)
    if guard.blocked:
        return {
            "reply": (
                f"{guard.message}\n\n"
                f"Suggested non-clinical comparison: **{guard.suggested_comparison}**\n"
                f"_{guard.disclaimer}_"
            ),
            "guardrail_triggered": True,
            "sources_used": [],
        }

    store = get_store()
    profile_res = process_user_profile(
        (req.user_profile or UserProfileInput()).model_dump(),
        db_path=store.db_path,
    )
    prof = profile_res["profile_summary"]

    matched_records: list[dict[str, Any]] = []
    try:
        hits = store.search_foods(req.message, limit=4) if hasattr(store, "search_foods") else []
        for h in hits:
            matched_records.append(
                {
                    "name": h.get("name"),
                    "state": h.get("state"),
                    "kcal_100g": h.get("energy_kcal"),
                    "protein_g": h.get("protein_g"),
                    "carbs_g": h.get("carbs_g"),
                    "fat_g": h.get("fat_g"),
                    "fiber_g": h.get("fiber_g"),
                    "sugar_g": h.get("sugar_g"),
                    "sodium_mg": h.get("sodium_mg"),
                    "source": h.get("source_name"),
                }
            )
    except Exception:
        matched_records = []

    system_prompt = (
        "You are NutriSCAN AI Assistant, a knowledgeable, friendly nutrition & food-comparison agent. "
        "Answer the user's questions clearly in structured, easy-to-read text (short paragraphs or bullet points). "
        "Ground your nutrition numbers in the provided Verified Food Database Records and Active Comparison Context. "
        "Tailor meal comparisons and portion tips to the user's non-clinical profile (age, BMI category, activity level, goal). "
        "NEVER diagnose diseases, prescribe medical diets, or give clinical treatment advice; keep everything educational and objective."
    )

    context_blob = json.dumps(
        {
            "user_profile": prof,
            "matched_database_foods": matched_records,
            "current_screen_comparison": req.active_comparison_context or "None active",
        },
        ensure_ascii=False,
    )

    conversation_lines = [f"GROUNDING CONTEXT:\n{context_blob}\n"]
    for turn in req.history[-6:]:
        prefix = "User" if turn.role == "user" else "Assistant"
        conversation_lines.append(f"{prefix}: {turn.content}")
    conversation_lines.append(f"User: {req.message}")
    full_prompt = "\n".join(conversation_lines)

    sources_used = [m["name"] for m in matched_records if m.get("name")]
    last_err: Exception | None = None
    location_blocked = False

    gemini_key = (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip()
    if gemini_key:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=gemini_key, http_options={"timeout": 15000})
        for model_name in ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-4-hydrogen"]:
            try:
                resp = client.models.generate_content(
                    model=model_name,
                    contents=full_prompt,
                    config=types.GenerateContentConfig(
                        system_instruction=system_prompt,
                        temperature=0.3,
                        max_output_tokens=600,
                    ),
                )
                reply_text = (resp.text or "").strip()
                if reply_text:
                    return {
                        "reply": reply_text,
                        "guardrail_triggered": False,
                        "model": model_name,
                        "sources_used": sources_used,
                    }
            except Exception as exc:
                last_err = exc
                print(f"GEMINI_AGENT_ERROR [{model_name}]: {exc!r}", flush=True)
                if _is_gemini_location_blocked(exc):
                    location_blocked = True
                    break
                continue

    groq_key = (os.getenv("GROQ_API_KEY") or "").strip()
    if groq_key and (location_blocked or not gemini_key or last_err is not None):
        try:
            reply_text, groq_model_label = _call_groq_agent(
                system_prompt=system_prompt,
                context_blob=context_blob,
                history=req.history,
                user_message=req.message,
            )
            return {
                "reply": reply_text,
                "guardrail_triggered": False,
                "model": groq_model_label,
                "sources_used": sources_used,
            }
        except Exception as exc:
            last_err = exc
            print(f"GROQ_AGENT_ERROR: {exc!r}", flush=True)

    if not gemini_key and not groq_key:
        raise HTTPException(status_code=500, detail="Neither GEMINI_API_KEY nor GROQ_API_KEY is configured.")

    raise HTTPException(status_code=502, detail=f"AI Agent unavailable: {last_err}")