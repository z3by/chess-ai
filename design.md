# System Architecture and Design Document

## 1. High-Level Architecture

The application will follow a standard Client-Server architecture.

```mermaid
graph TD
    Client[Frontend: Next.js + React]
    API[Backend: FastAPI Python]
    Stockfish[Stockfish Engine Binary]
    Gemini[Google Gemini API]
    CV_Model[Computer Vision Model / PyTorch]

    Client <-->|REST API / WebSockets| API
    API <-->|Subprocess| Stockfish
    API <-->|HTTP API| Gemini
    API <-->|Inference| CV_Model
```

## 2. Frontend Design (Next.js & React)

### 2.1 UI/UX Aesthetics
- **Theme**: Premium Dark Mode by default.
- **Colors**: Deep slate/charcoal backgrounds, vibrant accent colors for move categorization (e.g., Cyan for Brilliant, Red for Blunder, Green for Best Move).
- **Typography**: Inter or Roboto for clean, modern readability.
- **Animations**: CSS transitions for piece movements, pulsing evaluation bars, and sliding menus.

### 2.2 Core Components
1. **ChessBoardComponent**: An interactive board built on top of `react-chessboard`. Handles drag-and-drop, valid move highlighting, and displaying previous move arrows.
2. **AnalysisPanel**: Displays the evaluation bar (white/black advantage), move history in standard algebraic notation, and categorization icons next to each move.
3. **ControlPanel**: Buttons for "Hint", "Flip Board", "Resign", "New Game", and game mode selection.
4. **ImageUploadModal**: A drag-and-drop zone for users to upload screenshots or photos of chess boards.

## 3. Backend Design (FastAPI Python)

### 3.1 Why Python?
Python is the natural choice because it natively supports `python-chess` (the industry standard for chess logic), easily integrates with ML/CV frameworks (PyTorch, OpenCV), and integrates seamlessly with the Gemini API.

### 3.2 Core Modules
1. **Game State Manager**: Validates moves using `python-chess`. Maintains board states using FEN strings.
2. **Engine Controller**: Wraps a local Stockfish executable. Provides asynchronous evaluation of positions and retrieves the best lines (multi-PV).
3. **LLM Controller**: Constructs prompts containing the board state, sends them to Gemini, and parses the response. Includes a retry mechanism for illegal moves.
4. **Computer Vision Pipeline**:
   - Takes a Base64 image or multipart upload.
   - Applies pre-processing (grayscale, edge detection, perspective warp if physical board).
   - Runs inference to detect pieces on the 64 squares.
   - Generates and returns a FEN string.

## 4. API Specification

### `POST /api/game/move/llm`
- **Request**: `{ "fen": "current_board_state", "history": ["e4", "e5"] }`
- **Response**: `{ "move": "Nf3", "thought_process": "Developing the knight and attacking e5..." }`

### `GET /api/game/evaluate`
- **Query**: `?fen=state&depth=15`
- **Response**: `{ "score": 1.2, "best_move": "d4", "categorization": "good" }`

### `POST /api/vision/import`
- **Request**: Multipart form data with an image file.
- **Response**: `{ "fen": "rnbqkbnr/...", "confidence": 0.98 }`

## 5. Move Categorization Logic

Categorizations are calculated by comparing the Stockfish evaluation before and after the user's move:
- **Best Move**: The move Stockfish recommended.
- **Excellent/Good**: Centipawn loss is minimal (e.g., 0 to -50 cp).
- **Inaccuracy**: Centipawn loss is moderate (-50 to -100 cp).
- **Mistake**: Centipawn loss is significant (-100 to -300 cp).
- **Blunder**: Centipawn loss is massive (<-300 cp) or changes the game outcome from win to draw/loss.
- **Brilliant**: A move that sacrifices material but dramatically improves the evaluation (requires deeper engine search).
