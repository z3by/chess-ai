import os
import pytest
import chess
import numpy as np
import cv2
from fastapi.testclient import TestClient

# Add current dir to path just in case
import sys
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from main import app
from engine import StockfishEngine
from vision import ChessBoardVision

client = TestClient(app)

def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"

def test_evaluate_basic():
    # Starting FEN
    start_fen = chess.STARTING_FEN
    response = client.get(f"/api/game/evaluate?fen={start_fen}&depth=5")
    
    # If stockfish is not installed yet, it will fail with 500
    if response.status_code == 200:
        data = response.json()
        assert "score" in data
        assert "best_move" in data
        assert "score_str" in data
        assert data["categorization"] is None
    else:
        assert response.status_code == 500
        detail = response.json()["detail"]
        assert "binary not found" in detail or "Failed to start" in detail

def test_vision_dummy():
    # Create a dummy checkerboard image
    img = np.ones((400, 400, 3), dtype=np.uint8) * 255
    cell = 400 // 8
    for r in range(8):
        for c in range(8):
            color = (240, 240, 240) if (r + c) % 2 == 0 else (120, 120, 120)
            img[r*cell:(r+1)*cell, c*cell:(c+1)*cell] = color
            
    temp_img_path = "temp_test_board.png"
    cv2.imwrite(temp_img_path, img)
    
    try:
        vision = ChessBoardVision()
        result = vision.parse_board_image(temp_img_path)
        assert "fen" in result
        assert "confidence" in result
        # Check that the FEN is a valid chess FEN structure
        board = chess.Board(result["fen"])
        assert board is not None

    finally:
        if os.path.exists(temp_img_path):
            os.remove(temp_img_path)

def test_move_llm_without_key():
    # Calling get_llm_move without a valid API key should raise error
    response = client.post("/api/game/move/llm", json={
        "fen": chess.STARTING_FEN,
        "history": [],
        "max_retries": 1
    })
    if os.environ.get("GEMINI_API_KEY"):
        assert response.status_code in [200, 500]
    else:
        assert response.status_code == 500
        assert "GEMINI_API_KEY" in response.json()["detail"]
