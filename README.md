# NutriSCAN — Smart Nutrient Intelligence

[![Live Demo](https://img.shields.io/badge/Live%20Website-nutri--scan--theta--nine.vercel.app-57c1ff?style=for-the-badge&logo=vercel&logoColor=white)](https://nutri-scan-theta-nine.vercel.app/)
[![Backend](https://img.shields.io/badge/Backend-FastAPI%20%7C%20Python-ff6363?style=for-the-badge&logo=fastapi&logoColor=white)](#tech-stack)
[![Frontend](https://img.shields.io/badge/Frontend-React%2018%20%7C%20TypeScript%20%7C%20Three.js-61dafb?style=for-the-badge&logo=react&logoColor=black)](#tech-stack)
[![RAG](https://img.shields.io/badge/RAG-SQLite%20%2B%20ChromaDB-f59e0b?style=for-the-badge)](#5-step-architecture--data-flow)

> **Live Web App:** **[https://nutri-scan-theta-nine.vercel.app/](https://nutri-scan-theta-nine.vercel.app/)**

**NutriSCAN** is a multimodal AI food and nutrient intelligence platform for factual, portion-scaled nutrition comparisons and full-plate (Thali) benchmarking. It combines **Vision AI** (single-dish recognition and multi-item plate scanning), **User Profile & BMI Processing**, **Hybrid SQLite + ChromaDB RAG retrieval** over **USDA FoodData Central** and **ICMR-NIN IFCT 2017**, **CDC NHANES 2017–2018** population benchmarks, a deterministic **Python Math & Nutrition Rules Engine**, **pre-retrieval clinical advice guardrails**, and a **RAG-grounded AI Copilot sidebar**.

---

## Visual Walkthrough

### 1. Multimodal Workspace & 3D Molecular UI
Type natural-language queries (`Compare 150g cooked quinoa vs 100g rolled oats`), upload food photos, scan a full multi-item Thali in one click, or press `Ctrl + K` to launch preset benchmarks—backed by an interactive Three.js molecular lattice (`NutriScene3D`) and live profile customization.

![NutriSCAN Multimodal Workspace](docs/images/01-workspace-home.png)

---

### 2. Pairwise Food Comparison, Quality Verdict & Visual Nutrient Profile
Compare any two foods at exact gram portions with a deterministic **0–100 Quality Verdict & Score**, practical pairing tips, an interactive **Recharts** grouped bar chart across four unit scales (`Macros (g)`, `Na / K / Ca (mg)`, `Iron (mg)`, `Energy (kcal)`), and a full nutrient breakdown table showing `A − B` differences, `% vs B`, and `% of CDC NHANES 2017–2018 observed daily medians`.

![Pairwise Food Comparison and Nutrient Chart](docs/images/02-pairwise-comparison.png)

---

### 3. Multi-Food & Full Thali Matrix (2 to 8 Items)
Benchmark an entire meal platter or Indian Thali (e.g., *Idli, Masala Dosa, Sambar, Coconut Chutney*) side by side. Each dish is scored against your active goal, ranked (`#1` to `#N`), and displayed in a cross-item nutrient matrix highlighting the `HIGHEST` and `LOWEST` values alongside NHANES cohort medians.

![Multi-Food Thali Ranking and Nutrient Matrix](docs/images/03-multi-thali-matrix.png)

---

### 4. Grounded NutriSCAN AI Copilot
Open the floating **NutriSCAN AI Agent** sidebar at any time to ask follow-up questions about the foods currently on your screen, explore meal swaps, or ask how to boost protein/fiber—grounded in your active profile, verified database records, and clinical guardrails.

![NutriSCAN AI Copilot Sidebar](docs/images/04-ai-copilot.png)

---

## Key Features

- **3 Flexible Input Modes (`frontend/src/components/InputPanel.tsx`)**:
  - **Quick Text Comparison**: Free-text parsing (`"150g cooked quinoa vs 100g rolled oats"`, `"ragi vs moong dal"`) with one-click example chips and guardrail demos.
  - **Single-Food & Mixed Photo Mode**: Drag-and-drop food photos (`POST /api/identify-image`) returning top-3 editable food predictions, seamlessly mixable with text slots and custom gram weights.
  - **1-Click Full Thali / Plate Scanner**: Upload a single platter photo (`POST /api/identify-plate`) to automatically detect 2–8 distinct items with estimated gram serving sizes and compare them all at once.
- **Vision AI with Multi-Provider Fallback (`backend/vision.py`)**:
  - Uses Gemini Vision (`gemini-3.5-flash-lite` / `gemini-3.8-flash` / `gemini-4-hydrogen`) with automatic **Groq Vision** (`qwen/qwen3.8-27b`) fallback if geo-blocked/unavailable, plus an offline filename-heuristic fallback for zero-key local testing.
- **Personalized Context Filter (`backend/profile_processor.py`)**:
  - Configures **Age** (`18–90`, mapped to NHANES brackets `18-39`, `40-59`, `60+`), **Height (cm)** & **Weight (kg)** (live auto-calculated BMI and NHANES BMI bucket), **Activity Level** (`PAQ_J` cohort bucket), **Goal** (`Balanced`, `Higher Protein Focus`, `Higher Fiber / Lower Sugar`, `Lower Sodium`, `Lower Calorie Density`), and multi-select **Health / Wellness Contexts**.
- **Hybrid SQLite + ChromaDB RAG (`backend/rag_store.py`, `backend/ingest_usda.py`)**:
  - Combines structured SQLite nutrient records with a zero-network deterministic word + character n-gram embedding index (`FoodNgramEmbeddingFunction`, 384-dim) in ChromaDB over **USDA FoodData Central** and **ICMR-NIN IFCT 2017** foods, with live USDA FDC API fallback when an item isn't cached locally.
- **100% Deterministic Arithmetic (`backend/math_engine.py`, `backend/rules_engine.py`)**:
  - All portion scaling (`grams / 100.0`), `A − B` deltas, `%` differences, `protein_per_100kcal`, `% of NHANES observed median`, and `0–100` Nutrient Quality Scores are computed strictly in Python—never by an LLM.
- **Pre-Retrieval Clinical Guardrail (`backend/guardrail.py`)**:
  - Blocks medical diagnoses, therapeutic diet prescriptions, or condition-specific treatment queries (e.g., diabetes, hypertension, PCOS, dosage/meal plans) prior to retrieval and offers a one-click redirect to an objective educational lens comparison.
- **Raycast-Style Command Palette & Exportable Reports**:
  - Press `Ctrl + K` (or click **Quick Presets**) to launch instant 2-food and 4-item South Indian Thali comparisons, and copy/download `.md` or print PDF reports via **Final Generated Report**.

---

## 5-Step Architecture & Data Flow

```mermaid
flowchart LR
    A["1. Multimodal Input & Profile<br/>Text / Photo / Full Thali + BMI Filter"] --> B["2. Pre-Retrieval Guardrail<br/>Blocks clinical/medical intent"]
    B --> C["3. Vision AI & Hybrid RAG<br/>Gemini/Groq Vision + SQLite/ChromaDB<br/>USDA FDC • IFCT 2017 • NHANES"]
    C --> D["4. Deterministic Rules Engine<br/>Python scaling, A-B diffs,<br/>Quality Score & NHANES %"]
    D --> E["5. Grounded Output & Copilot<br/>Insights, Charts, Reports, AI Chat"]
```

1. **User Profile & Multimodal Input Layer (`InputPanel.tsx`, `ContextFilter.tsx`)**: Captures free-text queries, 1–2 dish images, or a 2–8 item plate alongside Age, Height/Weight (live BMI), Activity Level, Wellness Contexts, and Goal.
2. **Pre-Retrieval Clinical Guardrail (`backend/guardrail.py`)**: Screens incoming comparison and chat text against clinical condition and therapeutic-intent patterns before database retrieval or LLM calls.
3. **Profile Processing & Vision/RAG Retrieval (`profile_processor.py`, `vision.py`, `rag_store.py`, `nhanes_benchmarks.py`)**: Computes BMI and maps the user to CDC NHANES 2017–2018 cohorts, identifies photographed foods, and resolves per-100 g records from SQLite/ChromaDB (with live USDA FDC fallback).
4. **Deterministic Math & Rules Engine (`math_engine.py`, `rules_engine.py`)**: Scales all 10 tracked nutrients (`Energy`, `Protein`, `Carbohydrates`, `Dietary Fiber`, `Total Sugars`, `Total Fat`, `Sodium`, `Potassium`, `Iron`, `Calcium`), prioritizes context-relevant rows, computes `0–100` quality scores, tags (`Higher Protein`, `Lower Sodium`, etc.), and practical pairing suggestions.
5. **Tailored Insights, Reports & AI Agent (`llm_service.py`, `main.py`, `AIAgentSidebar.tsx`)**: Produces a 1-sentence Profile Context Summary + 3–4 strictly grounded bullet points, clickable source links, exportable Markdown/PDF reports, and an interactive RAG-grounded AI Copilot (`Gemini` with `Groq` fallback).

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Recharts, Three.js (`@react-three/fiber`, `@react-three/drei`) |
| **Backend API** | FastAPI, Pydantic v2, Uvicorn, Python |
| **RAG & Data** | SQLite, ChromaDB (custom 384-dim `FoodNgramEmbeddingFunction`), Pandas, NumPy |
| **Vision & AI** | Google GenAI SDK (Gemini Vision & Text), Groq API fallback (`qwen/qwen3.8-27b` Vision, `openai/gpt-oss-120b` Chat) |
| **Nutrition Datasets** | USDA FoodData Central (FDC), ICMR-NIN IFCT 2017, CDC NHANES 2017–2018 (`DEMO_J`, `BMX_J`, `PAQ_J`, `DR1TOT_J`, `DIQ_J`, `BPX_J`) |
| **Hosting** | Vercel (Frontend) |

---

## Project Structure

```text
NutriSCAN/
├── backend/
│   ├── main.py                  # FastAPI app & endpoints (/api/compare, /api/compare-multi, /api/identify-*, /api/agent/chat)
│   ├── vision.py                # Single-food & multi-item Thali Vision AI (Gemini + Groq Vision + offline fallback)
│   ├── rag_store.py             # Hybrid SQLite + ChromaDB semantic/n-gram food lookup
│   ├── ingest_usda.py           # Live USDA FDC API fetcher & ICMR-NIN IFCT 2017 CSV importer
│   ├── seed_data.py             # Curated offline USDA FDC & IFCT 2017 starter dataset
│   ├── nhanes_benchmarks.py     # CDC NHANES 2017–2018 .XPT processor & cohort lookup
│   ├── profile_processor.py     # BMI calculation, NHANES bracket mapping & priority nutrients
│   ├── math_engine.py           # Deterministic portion scaling, A-B diffs & NHANES % medians
│   ├── rules_engine.py          # 0–100 Quality Score, profile tags, culinary tips & exportable report
│   ├── guardrail.py             # Pre-retrieval clinical/medical advice detector & educational redirect
│   ├── llm_service.py           # Natural-language query parser & grounded Tailored Insights generator
│   ├── data/nhanes_benchmarks.json
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.tsx              # Main workspace, Bento grid, Ctrl+K launcher & state wiring
│   │   ├── api.ts               # VITE_API_URL helper
│   │   ├── types.ts             # TypeScript interfaces for API payloads
│   │   └── components/
│   │       ├── NutriScene3D.tsx         # Three.js molecular background lattice
│   │       ├── InputPanel.tsx           # Quick text, single photo, full-plate scan & 2–8 item builder
│   │       ├── ContextFilter.tsx        # Age, Height/Weight (live BMI), Activity, Contexts & Goal
│   │       ├── CommandPaletteModal.tsx  # Raycast-style Ctrl+K preset launcher
│   │       ├── ModelVerdictCard.tsx     # 0–100 Quality Verdict & practical pairing suggestions
│   │       ├── NutrientChart.tsx        # Recharts grouped bar chart (Macros, Minerals, Iron, Energy)
│   │       ├── ComparisonTable.tsx      # Detailed A vs B table with priority rows & NHANES % medians
│   │       ├── MultiComparisonView.tsx  # 2–8 item ranking cards & side-by-side nutrient matrix
│   │       ├── ExplanationCard.tsx      # Tailored Food Insights card
│   │       ├── FinalReportCard.tsx      # Copy / Download .md / Print PDF report card
│   │       ├── SourceLinksCard.tsx      # USDA FDC, IFCT 2017 & CDC NHANES traceability links
│   │       ├── GuardrailBanner.tsx      # Clinical boundary notice & 1-click objective redirect
│   │       └── AIAgentSidebar.tsx       # Floating NutriSCAN AI Copilot chat drawer
│   └── package.json
├── tests/
│   ├── test_pipeline.py
│   ├── test_nhanes_feature.py
│   └── test_profile_rules.py
├── docs/images/                 # Live UI screenshots used in this README
└── .env.example
```

---

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health check, seeded food count, NHANES origin, and configuration flags |
| `GET` | `/api/foods` | List all indexed foods in the SQLite + ChromaDB RAG store |
| `GET` | `/api/nhanes/benchmarks` | Retrieve CDC NHANES 2017–2018 cohort medians by age group, activity, and BMI range |
| `POST` | `/api/identify-image` | Identify a single food image (returns top-3 editable predictions) |
| `POST` | `/api/identify-plate` | Scan a full meal/Thali photo and detect 2–8 individual items with gram estimates |
| `POST` | `/api/compare` | Run guardrail check, profile mapping, RAG lookup, deterministic math, rules verdict & tailored insights |
| `POST` | `/api/compare-multi` | Compare 2–8 food items simultaneously with goal-aligned ranking and nutrient matrix |
| `POST` | `/api/agent/chat` | Conversational AI Copilot grounded in active comparison context, user profile, and RAG foods |

---

## Local Setup & Run Instructions

### 1. Clone the Repository
```bash
git clone https://github.com/kuruvaJayanth/NutriSCAN.git
cd NutriSCAN
```

### 2. Configure Environment Variables (Optional for Offline Seeded Demo)
```bash
cp .env.example .env
```
Supported environment variables in `.env` (or `backend/.env`):
```env
# Optional: Google Gemini for Vision AI, NLP parsing, Insights & AI Agent
GEMINI_API_KEY=your_gemini_api_key_here

# Optional: Groq fallback for AI Agent chat & Vision AI
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=openai/gpt-oss-120b

# Optional: Live USDA FoodData Central API lookup for uncached foods
USDA_FDC_API_KEY=your_usda_fdc_api_key_here
```
> Note: Even without API keys, NutriSCAN runs locally using the deterministic query parser, seeded USDA/IFCT food database (`backend/seed_data.py`), cached CDC NHANES cohort medians (`backend/data/nhanes_benchmarks.json`), and deterministic grounded explanations.

### 3. Backend Setup & Run
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8000
```

#### Optional: Process Raw CDC NHANES 2017–2018 `.XPT` Files
Place `DEMO_J.XPT`, `BMX_J.XPT`, `PAQ_J.XPT`, `DR1TOT_J.XPT`, `DIQ_J.XPT`, and `BPX_J.XPT` into `data/nhanes/` and run:
```bash
cd backend
python nhanes_benchmarks.py --nhanes-dir ../data/nhanes
```

#### Optional: Ingest Additional USDA / IFCT Foods
```bash
cd backend
python ingest_usda.py --foods "rolled oats" "cooked quinoa" "paneer"
# or import an IFCT 2017 CSV:
python ingest_usda.py --ifct-csv path/to/ifct2017.csv
```

### 4. Frontend Setup & Run
```bash
cd frontend
npm install
npm run dev
```
Open **`http://127.0.0.1:5173`** in your browser (set `VITE_API_URL` in `frontend/.env` if pointing to a remote backend).

### 5. Run Automated Tests
```bash
pytest tests/test_pipeline.py tests/test_nhanes_feature.py tests/test_profile_rules.py -v
```

---

## Data Sources & Disclaimer

- **Food Composition**: [USDA FoodData Central](https://fdc.nal.usda.gov/) & [ICMR-NIN IFCT 2017](https://www.nin.res.in/ebooks/IFCT2017.pdf)
- **Population Benchmarks**: [CDC NHANES 2017–2018](https://wwwn.cdc.gov/nchs/nhanes/continuousnhanes/default.aspx?BeginYear=2017)

> **Informational Disclaimer:** Comparison data is based on USDA FDC, ICMR-NIN IFCT 2017, and CDC NHANES 2017–2018 observational survey medians. NutriSCAN is an educational food nutrient reference tool and does **not** provide personalized clinical, medical, or therapeutic dietary advice.
