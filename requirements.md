# Detailed System Requirements

## 1. Functional Requirements (FR)

### 1.1 Core Game Mechanics
- **FR1.1.1**: The system must enforce standard rules of chess, including legal moves, castling, en passant, promotion, check, checkmate, and stalemate.
- **FR1.1.2**: The system must support importing and exporting game states using standard FEN (Forsyth-Edwards Notation).
- **FR1.1.3**: The system must support importing and exporting full match histories using PGN (Portable Game Notation).
- **FR1.1.4**: The system must maintain an ordered move history in standard algebraic notation.
- **FR1.1.5**: The system must support configurable timers (e.g., Bullet, Blitz, Rapid, Classical) and accurately decrement time per player.

### 1.2 Game Modes
- **FR1.2.1**: The system must allow the user to play against the Gemini LLM.
- **FR1.2.2**: The system must allow the user to play against the Stockfish chess engine with adjustable ELO/difficulty parameters.
- **FR1.2.3**: The system must provide a Sandbox mode where users can freely make moves for both sides without a timer.

### 1.3 Computer Vision Board Import
- **FR1.3.1**: The user must be able to upload an image file (PNG, JPG, JPEG) of a digital or physical chessboard.
- **FR1.3.2**: The system must process the uploaded image and identify the 8x8 grid.
- **FR1.3.3**: The system must classify each piece on the board and determine its exact square.
- **FR1.3.4**: The system must output a valid FEN string representing the detected state.
- **FR1.3.5**: If the image is unclear or the detection confidence is low, the system must prompt the user to manually correct the board state before starting the game.

### 1.4 AI Opponent (Gemini)
- **FR1.4.1**: The system must provide the current board state (via FEN or PGN) to the Gemini API.
- **FR1.4.2**: The system must validate the LLM's suggested move.
- **FR1.4.3**: If the LLM suggests an illegal move, the system must automatically prompt the LLM again with an error description until a legal move is provided (up to a defined retry limit).

### 1.5 Game Analysis & Coaching
- **FR1.5.1**: The system must continuously evaluate the board state using a background engine (Stockfish) to provide an evaluation score (e.g., +2.3 or -1.5).
- **FR1.5.2**: The system must allow the user to request a "Next Best Move" hint, highlighting the engine's recommended move.
- **FR1.5.3**: The system must categorize every move made by the user into specific labels (e.g., Brilliant, Best, Excellent, Good, Book, Inaccuracy, Mistake, Blunder, Missed Win).
- **FR1.5.4**: Move categorization must be based on the centipawn evaluation difference before and after the move.

## 2. Non-Functional Requirements (NFR)

### 2.1 Performance
- **NFR2.1.1**: The Stockfish engine evaluation must return a baseline score within 500ms to maintain real-time UI responsiveness.
- **NFR2.1.2**: Gemini AI moves must be returned within 3-5 seconds. Long waits should display a "thinking" indicator.
- **NFR2.1.3**: Computer Vision image processing must complete and return a FEN within 5 seconds.

### 2.2 Usability & UI/UX
- **NFR2.2.1**: The web application must be fully responsive, scaling gracefully on mobile phones, tablets, and desktop monitors.
- **NFR2.2.2**: The UI must adhere to modern design principles, utilizing smooth animations for piece movements and clear visual indicators for move categorizations.
- **NFR2.2.3**: Drag-and-drop mechanics must be intuitive and allow for click-to-move as an alternative.

### 2.3 Reliability & Error Handling
- **NFR2.3.1**: The system must gracefully handle Gemini API rate limits and timeouts, notifying the user without crashing the application.
- **NFR2.3.2**: The system must cleanly handle invalid image uploads (e.g., non-chessboard images) and return a clear user-facing error message.
