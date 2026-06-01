from fastapi import FastAPI, UploadFile, File, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import os
import tempfile
import logging

from engine import StockfishEngine
from gemini_player import GeminiPlayer
from vision import ChessBoardVision

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="Chess AI Backend")

# Enable CORS for frontend integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize engines and helpers
engine = StockfishEngine()
gemini_player = GeminiPlayer()
vision_parser = ChessBoardVision()

@app.on_event("shutdown")
def shutdown_event():
    logger.info("Shutting down backend and stopping Stockfish engine...")
    engine.stop()

class LLMMoveRequest(BaseModel):
    fen: str
    history: Optional[List[str]] = []
    max_retries: Optional[int] = 3
    personality: Optional[str] = "balanced"

@app.get("/api/game/evaluate")
def evaluate_game(
    fen: str = Query(..., description="The current position in FEN"),
    previous_fen: Optional[str] = Query(None, description="The FEN before the last move was made"),
    move: Optional[str] = Query(None, description="The last move made (UCI or SAN)"),
    depth: Optional[int] = Query(12, description="Search depth for Stockfish")
):
    """
    Evaluates the current chess position using Stockfish.
    If previous_fen and move are provided, calculates the move quality category.
    """
    try:
        # Evaluate current position
        eval_res = engine.evaluate_position(fen, depth=depth)
        
        # Calculate move categorization if possible
        categorization = None
        if previous_fen and move:
            categorization = engine.categorize_move(previous_fen, move, depth=depth)
            
        return {
            "score": eval_res["score"],
            "score_str": eval_res["score_str"],
            "best_move": eval_res["best_move"],
            "depth": eval_res["depth"],
            "categorization": categorization
        }
    except Exception as e:
        logger.error(f"Error in /api/game/evaluate: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/game/move/llm")
def get_llm_move(req: LLMMoveRequest):
    """
    Uses Google Gemini API to calculate the next chess move.
    Validates move legality using python-chess and retries up to max_retries if illegal.
    """
    try:
        res = gemini_player.get_move(req.fen, req.history, max_retries=req.max_retries, personality=req.personality)
        return res
    except Exception as e:
        logger.error(f"Error in /api/game/move/llm: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/vision/import")
async def import_board_image(file: UploadFile = File(...)):
    """
    Processes an uploaded screenshot of a chessboard using OpenCV.
    Detects the 8x8 grid and piece positions, returning a FEN representation.
    """
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Uploaded file is not a valid image.")
        
    try:
        suffix = os.path.splitext(file.filename)[1]
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            content = await file.read()
            tmp.write(content)
            tmp_path = tmp.name
            
        try:
            res = vision_parser.parse_board_image(tmp_path)
            return res
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)
    except Exception as e:
        logger.error(f"Error in /api/vision/import: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/health")
def health_check():
    """Returns the backend status and availability of the Stockfish binary."""
    # Re-check binary path in case it was installed after startup
    if not engine.binary_path:
        engine.binary_path = engine._find_stockfish()
        
    return {
        "status": "ok",
        "stockfish_available": engine.binary_path is not None,
        "stockfish_path": engine.binary_path
    }
