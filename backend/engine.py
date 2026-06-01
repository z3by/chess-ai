import os
import shutil
import subprocess
import logging
import chess
import chess.engine

logger = logging.getLogger(__name__)

class StockfishEngine:
    def __init__(self):
        self.binary_path = self._find_stockfish()
        self.engine = None

    def _find_stockfish(self) -> str:
        """Find Stockfish binary in the system PATH or common macOS installation paths."""
        # 1. Check system PATH
        path = shutil.which("stockfish")
        if path:
            return path
        
        # 2. Check brew path on Apple Silicon
        brew_silicon = "/opt/homebrew/bin/stockfish"
        if os.path.exists(brew_silicon):
            return brew_silicon
        
        # 3. Check brew path on Intel Mac
        brew_intel = "/usr/local/bin/stockfish"
        if os.path.exists(brew_intel):
            return brew_intel
        
        # 4. Check standard Linux path (Debian/Ubuntu)
        linux_default = "/usr/games/stockfish"
        if os.path.exists(linux_default):
            return linux_default
            
        # 5. Check project directory
        project_local = os.path.join(os.path.dirname(__file__), "stockfish")
        if os.path.exists(project_local):
            return project_local
            
        return None

    def start(self):
        """Starts the Stockfish engine process if not already running."""
        if not self.binary_path:
            # Try to auto-install via brew if on macOS
            try:
                logger.info("Stockfish not found. Attempting to install via Homebrew...")
                subprocess.run(["brew", "install", "stockfish"], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                self.binary_path = self._find_stockfish()
            except Exception as e:
                logger.warning(f"Could not install Stockfish via brew: {e}")
                
        if not self.binary_path:
            raise RuntimeError(
                "Stockfish binary not found. Please install Stockfish (e.g., 'brew install stockfish' on macOS) "
                "or place the binary in the backend directory."
            )
        
        if not self.engine:
            try:
                self.engine = chess.engine.SimpleEngine.popen_uci(self.binary_path)
            except Exception as e:
                logger.error(f"Failed to start Stockfish engine: {e}")
                raise RuntimeError(f"Failed to start Stockfish: {e}")

    def stop(self):
        """Stops the Stockfish engine process."""
        if self.engine:
            try:
                self.engine.quit()
            except Exception:
                pass
            self.engine = None

    def evaluate_position(self, fen: str, depth: int = 15) -> dict:
        """Evaluates a chess position and returns score and best move."""
        self.start()
        board = chess.Board(fen)
        
        # Analyze position
        info = self.engine.analyse(board, chess.engine.Limit(depth=depth))
        
        # Get score from current player's perspective
        score = info["score"].pov(board.turn)
        
        # Handle mate vs centipawns
        if score.is_mate():
            mate_in = score.mate()
            score_val = 100.0 if mate_in > 0 else -100.0
            score_str = f"M{mate_in}"
        else:
            score_val = score.score() / 100.0  # convert centipawns to pawns
            score_str = f"{score_val:+.2f}"
            
        best_move_list = info.get("pv")
        best_move_str = board.san(best_move_list[0]) if best_move_list else None
        
        return {
            "score": score_val,
            "score_str": score_str,
            "best_move": best_move_str,
            "depth": depth
        }

    def categorize_move(self, prev_fen: str, move_uci: str, depth: int = 12) -> str:
        """
        Compare the position before the move to the position after to categorize the move quality.
        Returns one of: Brilliant, Best Move, Excellent, Good, Book Move, Inaccuracy, Mistake, Blunder, Missed Win.
        """
        self.start()
        board = chess.Board(prev_fen)
        
        # Parse the move
        try:
            move = chess.Move.from_uci(move_uci)
            if move not in board.legal_moves:
                # Try parsing SAN
                move = board.parse_san(move_uci)
        except Exception:
            try:
                move = board.parse_san(move_uci)
            except Exception:
                return "illegal"

        # Check if the move is a Book Move (e.g. standard openings - simple heuristic: first 5 full moves if they are standard)
        # For simplicity, we can check if it's in a list of basic openings, or just let it go. We will focus on centipawn loss.

        # Evaluate before the move
        info_before = self.engine.analyse(board, chess.engine.Limit(depth=depth))
        score_before = info_before["score"].pov(board.turn)  # from active player's perspective
        best_move_before = info_before.get("pv")[0] if info_before.get("pv") else None
        
        is_best_move = (move == best_move_before)
        
        # Get numerical centipawn value before
        if score_before.is_mate():
            val_before = 10000 - score_before.mate() if score_before.mate() > 0 else -10000 - score_before.mate()
        else:
            val_before = score_before.score()

        # Apply the move
        board.push(move)
        
        # Evaluate after the move (now it's opponent's turn, so we need to pov of previous player, i.e. not board.turn)
        info_after = self.engine.analyse(board, chess.engine.Limit(depth=depth))
        score_after = info_after["score"].pov(not board.turn)
        
        if score_after.is_mate():
            val_after = 10000 - score_after.mate() if score_after.mate() > 0 else -10000 - score_after.mate()
        else:
            val_after = score_after.score()

        # Loss is val_before - val_after (active player wants to maximize score)
        loss = val_before - val_after
        if loss < 0:
            loss = 0  # search depth variance might show positive gain
            
        # Check Missed Win: if active player had a winning advantage (> 200cp or mate in N) and lost it (eval < 0)
        if val_before > 200 and val_after < 0:
            return "Missed Win"
            
        if is_best_move or loss <= 5:
            # Check for Brilliant sacrifice heuristic:
            # If the piece moved is a Bishop, Knight, Rook, or Queen, and it moved to a square where it can be captured by a lower value piece (e.g. pawn),
            # and the evaluation remains high (loss <= 5), then it is Brilliant!
            board_before = chess.Board(prev_fen)
            piece_moved = board_before.piece_at(move.from_square)
            if piece_moved and piece_moved.piece_type in [chess.KNIGHT, chess.BISHOP, chess.ROOK, chess.QUEEN]:
                opponent_color = not board_before.turn
                attackers = board_before.attackers(opponent_color, move.to_square)
                has_pawn_attacker = any(board_before.piece_at(sq) and board_before.piece_at(sq).piece_type == chess.PAWN for sq in attackers)
                if has_pawn_attacker:
                    return "Brilliant"
            return "Best Move"
            
        if loss <= 20:
            return "Excellent"
        elif loss <= 50:
            return "Good"
        elif loss <= 100:
            return "Inaccuracy"
        elif loss <= 300:
            return "Mistake"
        else:
            return "Blunder"
