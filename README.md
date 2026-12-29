# CodeMentor

CodeMentor is a guided, static code-debugging web application built for Hackathon 2026. Learners submit code snippets, error messages, or questions to receive structured explanations, progressive hints, suggested fixes, language/difficulty-filtered session history, and interactive practice questions—without executing submitted code on the server.

## Tech Stack
* **Frontend:** React 18, Vite, Bootstrap 5, plain CSS (`frontend/src/styles.css`), native `fetch` API
* **Backend:** Python, Django, Django REST Framework (DRF), `django-cors-headers`, `python-dotenv`, `PyMySQL`
* **Database:** MySQL 8.x (`debug_sessions` and `practice_questions` tables)
* **AI Layer:** Gemini integration in `backend/mentor/services.py` (static JSON analysis & practice generation)

## Repository Structure
* `backend/` — Django project (`backend_project/`) and `mentor` app (`models.py`, `serializers.py`, `views.py`, `urls.py`, `services.py`, `migrations/`)
* `frontend/` — React + Vite dashboard (`src/App.jsx`, `src/api.js`, `src/main.jsx`, `src/styles.css`)
* `EVALUATION.md` — Test cases and scoring across Python, JavaScript, and Java (including valid code and prompt-injection checks)
* `DECISIONS.md` — Engineering and safety decisions
* `challenges.md`, `Frontend_And_Backend_Run_Instructions.pdf`, `Hackathon_2026_Style_Guide.pdf` — Hackathon specs and guides

## Local Setup & Run

### 1. Backend (Django)
Create `backend/.env` (do **not** commit it to Git) with your Django, MySQL, and LLM settings:
```env
SECRET_KEY=replace-with-a-strong-secret-key
DEBUG=True
ALLOWED_HOSTS=127.0.0.1,localhost
CORS_ALLOWED_ORIGINS=http://localhost:5173,[http://127.0.0.1:5173](http://127.0.0.1:5173)

DB_ENGINE=django.db.backends.mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=team-4
DB_USER=team-4
DB_PASSWORD=your_mysql_password

LLM_PROVIDER=gemini
LLM_API_KEY=your_gemini_api_key
LLM_MODEL=gemini-2.5-flash
