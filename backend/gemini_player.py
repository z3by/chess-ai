import os
import json
import logging
import chess
import google.generativeai as genai

logger = logging.getLogger(__name__)

class GeminiPlayer:
    def __init__(self):
        # Load local .env file manually if present to avoid extra dependencies
        for path in ['.env', '../.env', 'backend/.env', '../backend/.env']:
            if os.path.exists(path):
                try:
                    with open(path, 'r') as f:
                        for line in f:
                            line = line.strip()
                            if line and not line.startswith('#') and '=' in line:
                                key, val = line.split('=', 1)
                                key = key.strip()
                                val = val.strip().strip('"').strip("'")
                                os.environ[key] = val
                except Exception:
                    pass

        self.api_key = os.environ.get("GEMINI_API_KEY")
        if self.api_key:
            genai.configure(api_key=self.api_key)
        self.model_name = "gemini-3.5-flash"

    def get_move(self, fen: str, history: list, max_retries: int = 3, personality: str = "balanced") -> dict:
        """
        Gets a legal move from Gemini API for the given board state (FEN), move history, and AI personality.
        Uses python-chess to validate legality and performs retries if the move is illegal.
        """
        if not self.api_key:
            self.api_key = os.environ.get("GEMINI_API_KEY")
            if not self.api_key:
                raise ValueError("GEMINI_API_KEY environment variable is not set.")
            genai.configure(api_key=self.api_key)

        board = chess.Board(fen)
        legal_moves = [board.san(m) for m in board.legal_moves]
        legal_moves_uci = [m.uci() for m in board.legal_moves]
        
        if not legal_moves:
            raise ValueError("No legal moves available. The game is already over.")

        history_str = ", ".join(history) if history else "None"

        # Personalities prompt modifiers
        personality_prompts = {
            "balanced": (
                "You are a professional AI chess player. Play a balanced, standard, and logically sound game."
            ),
            "aggressive": (
                "You are a highly aggressive, tactical AI chess player. Play aggressively, look for direct attacks, "
                "prefer active attacking lines, and look for opportunities to create sharp tactical complications or kingside threats."
            ),
            "defensive": (
                "You are a rock-solid, defensive, and positional AI chess player. Focus on solid pawn structures, "
                "piece safety, defensive shapes, minimizing structural weaknesses, and play a secure, positional game."
            ),
            "chaos": (
                "You are an unpredictable, creative, and highly chaotic AI chess player. Play creative, unconventional, "
                "and tricky moves to confuse your opponent, preferring lines that lead to chaotic and double-edged positions."
            ),
            "coach": (
                "You are an educational AI chess coach playing a friendly game with a student. Play standard logical chess, "
                "but make sure your 'thought_process' is written in a helpful, coaching, and encouraging tone, explaining the "
                "tactical or positional idea behind your move so the student can learn."
            )
        }

        personality_instruction = personality_prompts.get(personality.lower(), personality_prompts["balanced"])
        
        prompt = (
            f"System Directive: {personality_instruction}\n\n"
            f"Current game state:\n"
            f"Current FEN: {fen}\n"
            f"Move History: {history_str}\n"
            f"Whose turn: {'White' if board.turn == chess.WHITE else 'Black'}\n\n"
            f"List of legal moves in SAN format: {', '.join(legal_moves)}\n"
            f"List of legal moves in UCI format: {', '.join(legal_moves_uci)}\n\n"
            f"You must choose one of the legal moves from the list above. Provide your response as a valid JSON object with the following fields:\n"
            f"- 'move': the chosen move in SAN or UCI format (must be strictly one of the legal moves listed above).\n"
            f"- 'thought_process': a brief explanation (1-2 sentences) of the strategic reasoning behind this move.\n\n"
            f"Response format: Return ONLY the JSON object, do not wrap it in markdown or write additional text."
        )

        model = genai.GenerativeModel(self.model_name)
        
        last_error = None
        for attempt in range(max_retries):
            try:
                response = model.generate_content(prompt)
                response_text = response.text.strip()
                
                # Strip markdown code blocks if wrapped
                if response_text.startswith("```"):
                    lines = response_text.splitlines()
                    if lines[0].startswith("```"):
                        lines = lines[1:]
                    if lines and lines[-1].startswith("```"):
                        lines = lines[:-1]
                    response_text = "\n".join(lines).strip()
                
                data = json.loads(response_text)
                suggested_move = data.get("move", "").strip()
                thought_process = data.get("thought_process", "")
                
                # Validate move
                parsed_move = None
                # Try parsing as UCI
                try:
                    move_obj = chess.Move.from_uci(suggested_move)
                    if move_obj in board.legal_moves:
                        parsed_move = move_obj
                except Exception:
                    pass
                
                # Try parsing as SAN
                if not parsed_move:
                    try:
                        move_obj = board.parse_san(suggested_move)
                        if move_obj in board.legal_moves:
                            parsed_move = move_obj
                    except Exception:
                        pass
                
                if parsed_move:
                    return {
                        "move": board.san(parsed_move),
                        "move_uci": parsed_move.uci(),
                        "thought_process": thought_process,
                        "retries": attempt
                    }
                else:
                    last_error = f"The move '{suggested_move}' is not legal or could not be parsed."
                    logger.warning(f"Gemini suggested illegal/unparseable move: '{suggested_move}' on attempt {attempt+1}")
                    prompt = (
                        f"The move you suggested ('{suggested_move}') was illegal or couldn't be parsed. "
                        f"Please choose strictly one move from the following legal moves list: {', '.join(legal_moves)} (or in UCI: {', '.join(legal_moves_uci)}).\n\n"
                        f"Again, respond ONLY with a JSON object containing 'move' and 'thought_process'."
                    )
            except Exception as e:
                last_error = str(e)
                logger.error(f"Error communicating with Gemini on attempt {attempt+1}: {e}")
                prompt = (
                    f"There was an error parsing your response or communicating with the API: {e}.\n"
                    f"Please try again. Choose strictly one move from the legal moves: {', '.join(legal_moves)}.\n\n"
                    f"Respond ONLY with a JSON object containing 'move' and 'thought_process'."
                )
        
        # Fallback to the first legal move
        fallback_move = list(board.legal_moves)[0]
        return {
            "move": board.san(fallback_move),
            "move_uci": fallback_move.uci(),
            "thought_process": f"Fallback move chosen automatically due to error: {last_error}",
            "retries": max_retries,
            "error": last_error
        }
