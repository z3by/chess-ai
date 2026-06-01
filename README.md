# ♟️ AI-Powered Chess Platform

A premium, interactive AI-powered chess platform featuring game modes against traditional chess engines (Stockfish) and state-of-the-art Large Language Models (Google Gemini), a dynamic real-time evaluation bar, move quality analysis (Brilliant, Best Move, Blunder, etc.), and a Computer Vision pipeline for importing chess board states directly from screenshots.

---

## 🌟 Key Features

*   **Play vs Gemini AI**: Challenge the Google Gemini model (`gemini-3.5-flash`), with legal move constraints and auto-retry loops verified by the backend.
*   **Play vs Stockfish Engine**: Play against a local Stockfish chess engine with configurable search depth and real-time board evaluations.
*   **Move Analysis & Coach Indicators**: After every move, the engine analyzes your play and highlights it visually with standard labels:
    *   🌟 **Brilliant**
    *   🏆 **Best Move**
    *   👍 **Excellent / Good**
    *   ⏱️ **Inaccuracy**
    *   ❓ **Mistake**
    *   ❌ **Blunder**
    *   🤦‍♂️ **Missed Win**
*   **Real-time Evaluation Bar**: A dynamic vertical evaluation bar that visualizes centipawn advantages and checkmate combinations.
*   **Computer Vision Board Import**: Upload screenshots of 2D digital chessboards (from Lichess, Chess.com, etc.). The system detects the grid, classifies pieces, generates a Forsyth-Edwards Notation (FEN) string, and loads the game state. Includes an intuitive manual-correction editor to fix any misidentified pieces.
*   **Move History Sidebar**: A scrollable history log formatting moves in Standard Algebraic Notation (SAN).
*   **Fully Responsive & Premium Dark Theme**: Beautiful modern glassmorphism design styled with Vanilla CSS for visual excellence, locking scroll behaviors for a premium, native-app feel on desktop viewports.

---

## 🏗️ Architecture & Technology Stack

The application is structured as a decoupled multi-container application:

```mermaid
graph TD
    Client[Browser UI / React] -->|Relative API Calls /api/*| Nginx[Nginx Reverse Proxy]
    Nginx -->|Proxy Pass /api/*| Backend[FastAPI Backend]
    Backend -->|Local Process / UCI| Stockfish[Stockfish Chess Engine]
    Backend -->|HTTP API Call| Gemini[Google Gemini API]
    Backend -->|Image Processing| OpenCV[OpenCV Board Parser]
```

### Stack Components:
1.  **Frontend**:
    *   **React + Vite**: Interactive, single-page application framework.
    *   **react-chessboard**: Board rendering and piece drag-and-drop interactions.
    *   **chess.js**: Local move validation, FEN parsing, and game state validation.
    *   **Vanilla CSS**: Sleek dark mode, custom scrollbars, and animations.
2.  **Backend**:
    *   **FastAPI**: High-performance Python web API framework.
    *   **python-chess**: Server-side game validation, PGN/FEN manipulation.
    *   **OpenCV & NumPy**: Image grid detection, cell cropping, and piece classification.
    *   **google-generativeai SDK**: Connects to `gemini-3.5-flash` for intelligent, context-aware moves.
3.  **Deployment**:
    *   **Docker & Docker Compose**: Container orchestrator.
    *   **Nginx**: Reverse proxies API traffic and serves built frontend assets.

---

## 🚀 Getting Started with Docker (Recommended)

Dockerization containerizes the entire stack, preinstalling Stockfish and all required vision libraries so you can run the app with zero manual configuration.

### Prerequisites
*   [Docker](https://www.docker.com/products/docker-desktop/) installed on your machine.
*   A Google Gemini API key.

### Setup Instructions

1.  **Clone the Repository**
    ```bash
    git clone https://github.com/z3by/chess-ai.git
    cd chess-ai
    ```

2.  **Configure Environment Variables**
    Create a `.env` file at the root of the project:
    ```env
    GEMINI_API_KEY=your_actual_gemini_api_key_here
    ```
    *(Note: `.env` is already configured in `.gitignore` to prevent committing it to source control).*

3.  **Run the Containers**
    Build and start both services:
    ```bash
    docker compose up --build
    ```

4.  **Access the Application**
    *   Frontend application: [http://localhost](http://localhost) (Port 80)
    *   Backend API documentation: [http://localhost:8000/docs](http://localhost:8000/docs) (FastAPI Swagger UI)

To tear down the containers:
```bash
docker compose down
```

---

## 🔧 Native Development Setup

If you prefer to run the applications natively for debugging or development, follow the guides below.

### 1. Backend Setup

#### Prerequisites
*   Python 3.10 or higher.
*   **Stockfish Engine**: Must be installed on your local machine and available in your PATH (e.g. `brew install stockfish` on macOS, `sudo apt install stockfish` on Ubuntu/Debian).

#### Setup steps:
1.  Navigate to the backend directory:
    ```bash
    cd backend
    ```
2.  Create and activate a virtual environment:
    ```bash
    python3 -m venv .venv
    source .venv/bin/activate  # On Windows: .venv\Scripts\activate
    ```
3.  Install dependencies:
    ```bash
    pip install -r requirements.txt
    ```
4.  Configure environment variables (ensure `GEMINI_API_KEY` is present in your session or a `.env` file):
    ```bash
    export GEMINI_API_KEY=your_gemini_api_key
    ```
5.  Start the development server:
    ```bash
    uvicorn main:app --reload --port 8000
    ```

---

### 2. Frontend Setup

#### Prerequisites
*   Node.js (v18 or higher) and npm installed.

#### Setup steps:
1.  Navigate to the frontend directory:
    ```bash
    cd frontend
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```
3.  Start the Vite dev server:
    ```bash
    npm run dev
    ```
    The server will start on [http://localhost:5173](http://localhost:5173). Requests to `/api/*` will automatically be proxied to the backend at `http://localhost:8000` via Vite's proxy settings.

---

## 📡 API Reference

### `GET /api/game/evaluate`
Evaluates the current board state and classifies the last move made.
*   **Query Parameters**:
    *   `fen` (string, required): FEN string of current position.
    *   `previous_fen` (string, optional): FEN string before the last move.
    *   `move` (string, optional): Last move in UCI/SAN notation.
    *   `depth` (integer, optional): Stockfish evaluation depth (default `12`).
*   **Response**:
    ```json
    {
      "score": 0.45,
      "score_str": "+0.45",
      "best_move": "Nf3",
      "depth": 12,
      "categorization": "Best Move"
    }
    ```

### `POST /api/game/move/llm`
Asks the Gemini LLM player for the next move based on position history.
*   **Request Body**:
    ```json
    {
      "fen": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
      "history": ["e4", "e5"],
      "max_retries": 3
    }
    ```
*   **Response**:
    ```json
    {
      "move": "Nf3",
      "reasoning": "Developing the knight to control the center...",
      "retries": 0
    }
    ```

### `POST /api/vision/import`
Processes a digital chessboard screenshot and returns piece positions.
*   **Form Data**:
    *   `file` (binary image, required).
*   **Response**:
    ```json
    {
      "fen": "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
      "confidence": 0.94
    }
    ```

### `GET /health`
Validates backend operational status and Stockfish binary binding.

---

## 🛠️ Troubleshooting

### 1. Stockfish Engine Errors
*   **Docker environment**: The container automatically handles Stockfish installation. If evaluations fail, check container logs: `docker compose logs backend`.
*   **Native environment**: Ensure `stockfish` is in your environment PATH. You can check if the system can locate it by running `which stockfish` (or `where stockfish` on Windows).

### 2. OpenCV/Vision Import Failures
*   The Computer Vision import is optimized for **2D digital screenshots** (such as from Chess.com, Lichess, or ChessBase). Standard physical photos with high perspective distortion, reflections, or 3D angles may yield lower classification accuracy.
*   If pieces are misidentified, use the **manual board editor** built into the upload modal to adjust individual squares before loading the state.

### 3. API Port Conflicts
*   If port `80` (frontend HTTP) or `8000` (backend API) is already in use by another application on your system, update the port mapping in the `docker-compose.yml` file:
    ```yaml
    ports:
      - "8080:80"   # Exposes frontend on port 8080 instead
    ```
