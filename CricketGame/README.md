# Cricket Game Application

A full-stack cricket game application built with FastAPI (backend) and React/Vite (frontend).

## Tech Stack
- **Backend**: Python 3.11+, FastAPI, SQLAlchemy, WebSockets
- **Frontend**: Node.js 20+, React, TypeScript, Vite
- **Database**: SQLite (local `cricket.db`)

---

## Installation

### Clone the Repository
```bash
git clone https://github.com/username/cricket-game.git
cd cricket-game
```

---

## Backend Setup (MANDATORY)

⚠️ **IMPORTANT:** You must use a virtual environment.

1. **Navigate to the backend directory:**
   ```bash
   cd backend
   ```

2. **Create virtual environment:**
   ```bash
   python -m venv backend_venv
   ```

3. **Activate the environment (REQUIRED):**
   - **Windows:**
     ```cmd
     backend_venv\Scripts\activate
     ```
   - **Mac/Linux:**
     ```bash
     source backend_venv/bin/activate
     ```

4. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

5. **Run the backend server:**
   ```bash
   python -m main
   # OR
   uvicorn main:app --reload
   ```
   The backend will be available at `http://localhost:8000`.

---

## Frontend Setup

1. **Navigate to the frontend directory:**
   ```bash
   cd ../frontend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```
   The frontend will be available at `http://localhost:5173` (or similar).

---

## Environment Variables

- Copy `.env.example` in the `backend` folder to `.env` and configure if necessary.
- Frontend environment variables are managed via Vite (prefix `VITE_`).

---

## Notes
- **ALWAYS use the virtual environment for Python.**
- Do not commit `backend_venv`, `node_modules`, or `.env` files.
- The SQLite database `cricket.db` is ignored by git; it will be created automatically on first run.
