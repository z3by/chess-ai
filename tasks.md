# Project Tasks and Milestones

## Phase 1: Project Setup and Foundation
- [ ] **Task 1.1**: Initialize Next.js project with Tailwind CSS and TypeScript.
- [x] **Task 1.2**: Set up Python FastAPI backend environment (virtualenv, requirements.txt).
- [x] **Task 1.3**: Configure CORS and basic API communication between frontend and backend.
- [ ] **Task 1.4**: Define standardized color palettes, typography, and design tokens for the UI.

## Phase 2: Core Chess Implementation
- [ ] **Task 2.1**: Implement `react-chessboard` on the frontend.
- [ ] **Task 2.2**: Integrate `chess.js` on the frontend for immediate client-side move validation.
- [x] **Task 2.3**: Integrate `python-chess` on the backend to maintain an authoritative state.
- [ ] **Task 2.4**: Create basic game loop (make move, update FEN, update UI).
- [ ] **Task 2.5**: Implement move history sidebar with algebraic notation rendering.

## Phase 3: Engine Integration & Analysis
- [x] **Task 3.1**: Download and wrap Stockfish binary in the Python backend.
- [x] **Task 3.2**: Create `/api/evaluate` endpoint to return board score and best move.
- [ ] **Task 3.3**: Implement the visual Evaluation Bar component on the frontend.
- [x] **Task 3.4**: Implement the move categorization algorithm (calculating centipawn loss).
- [ ] **Task 3.5**: Design and display categorization icons (Brilliant, Blunder, etc.) in the move history.
- [ ] **Task 3.6**: Add "Hint" button feature.

## Phase 4: Gemini AI Integration
- [x] **Task 4.1**: Set up Google Gemini API credentials.
- [x] **Task 4.2**: Design the prompt system for Gemini (passing FEN, requesting structured move output).
- [x] **Task 4.3**: Create backend retry loop to handle invalid move formats from the LLM.
- [ ] **Task 4.4**: Implement "Player vs Gemini" mode in the frontend UI.
- [ ] **Task 4.5**: Show Gemini's "thought process" in a chat/text box alongside the game.

## Phase 5: Computer Vision Board Import
- [ ] **Task 5.1**: Research and select an appropriate open-source computer vision model for chessboards (e.g., a YOLO variant or CNN).
- [x] **Task 5.2**: Create the image preprocessing pipeline in Python (OpenCV).
- [x] **Task 5.3**: Create `/api/vision/import` endpoint to process image and return FEN.
- [ ] **Task 5.4**: Build the frontend Image Upload Modal (drag-and-drop UI).
- [ ] **Task 5.5**: Connect upload UI to backend and handle loading states and manual correction fallback.

## Phase 6: Polish and Deployment
- [ ] **Task 6.1**: Refine animations, sounds, and premium UI touches.
- [ ] **Task 6.2**: Ensure full responsive design for mobile browsers.
- [x] **Task 6.3**: Write unit tests for core game logic and API endpoints.
- [ ] **Task 6.4**: Deploy backend to a capable hosting provider (e.g., Render, Railway, or GCP).
- [ ] **Task 6.5**: Deploy frontend to Vercel or Netlify.
