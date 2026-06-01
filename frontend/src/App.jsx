import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Chess } from 'chess.js';
import ChessBoard from './components/ChessBoard/ChessBoard';
import EvalBar from './components/EvalBar/EvalBar';
import MoveHistory from './components/MoveHistory/MoveHistory';
import UploadModal from './components/UploadModal/UploadModal';
import EvalChart from './components/EvalChart/EvalChart';
import GameReview from './components/GameReview/GameReview';
import { playSound } from './utils/sounds';
import './App.css';

// Fallback move thoughts for Gemini simulation
const FALLBACK_THOUGHTS = [
  "Analyzing the pawn structure, I see an opportunity to claim center squares and establish space control.",
  "Developing my minor pieces early allows me to castle sooner and secure king safety.",
  "I am placing pressure on your advanced pawn to disrupt your central coordinate chain.",
  "Opening up a line for my bishop to attack along the long diagonal while maintaining defensive shapes.",
  "Securing my rook on a semi-open file to create back-rank complications in the late game.",
  "A tactical retreat of my knight to guard against potential queen infiltrations on the kingside."
];

export default function App() {
  const [gameMode, setGameMode] = useState('llm'); // 'llm' | 'engine' | 'sandbox'
  const [difficulty, setDifficulty] = useState(3); // 1 = Easy (Depth 5) to 5 = Master (Depth 17)
  const [boardOrientation, setBoardOrientation] = useState('white');
  const [fen, setFen] = useState('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  
  // History is an array of move objects: { san, from, to, categorization, score, thought }
  const [history, setHistory] = useState([]);
  const [activeMoveIndex, setActiveMoveIndex] = useState(null); // null means live game FEN
  
  const [evalScore, setEvalScore] = useState(0.0);
  const [isThinking, setIsThinking] = useState(false);
  const [hintMove, setHintMove] = useState(null);
  const [aiThought, setAiThought] = useState(null);
  
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isBackendOnline, setIsBackendOnline] = useState(null);
  
  // V2 Upgrades: Sound mute, AI playstyle personality, and post-game tabs
  const [isMuted, setIsMuted] = useState(false);
  const [aiPersonality, setAiPersonality] = useState('balanced'); // balanced | aggressive | defensive | chaos | coach
  const [sidebarTab, setSidebarTab] = useState('moves'); // moves | review
  
  // Time controls
  const [timeControl, setTimeControl] = useState(600); // Default: 10 mins (600s)
  const [whiteTime, setWhiteTime] = useState(600);
  const [blackTime, setBlackTime] = useState(600);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  
  const timerRef = useRef(null);
  
  // FEN/PGN Toolbar states
  const [showToolbar, setShowToolbar] = useState(false);
  const [inputFen, setInputFen] = useState('');

  // Core chess instance for status checks
  const liveGame = useRef(new Chess());

  // Check if backend is online on load
  useEffect(() => {
    const checkBackend = async () => {
      try {
        const response = await fetch('/api/game/evaluate?fen=rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1&depth=1', {
          signal: AbortSignal.timeout(2000)
        });
        setIsBackendOnline(response.ok);
      } catch (e) {
        setIsBackendOnline(false);
      }
    };
    checkBackend();
  }, []);

  // Prevent page scroll and pull-to-refresh when AI is thinking
  useEffect(() => {
    if (isThinking) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isThinking]);

  // Keyboard arrow keys move navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ignore if focus is in a text area or input field (e.g. FEN loading textbox)
      if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA') {
        return;
      }
      
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (history.length === 0) return;
        if (activeMoveIndex === null) {
          setActiveMoveIndex(history.length - 1);
        } else if (activeMoveIndex > 0) {
          setActiveMoveIndex(activeMoveIndex - 1);
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (history.length === 0 || activeMoveIndex === null) return;
        if (activeMoveIndex < history.length - 1) {
          setActiveMoveIndex(activeMoveIndex + 1);
        } else {
          setActiveMoveIndex(null); // Return to live game
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [history, activeMoveIndex]);

  // Auto-switch to review tab when game is over
  useEffect(() => {
    const game = liveGame.current;
    if (game.isGameOver() || whiteTime === 0 || blackTime === 0) {
      setSidebarTab('review');
    }
  }, [fen, whiteTime, blackTime]);

  // Format time (seconds to mm:ss)
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Timer Tick Hook
  useEffect(() => {
    if (isTimerRunning && gameMode !== 'sandbox' && !liveGame.current.isGameOver()) {
      timerRef.current = setInterval(() => {
        const turn = liveGame.current.turn();
        if (turn === 'w') {
          setWhiteTime((prev) => {
            if (prev <= 1) {
              clearInterval(timerRef.current);
              setIsTimerRunning(false);
              return 0;
            }
            return prev - 1;
          });
        } else {
          setBlackTime((prev) => {
            if (prev <= 1) {
              clearInterval(timerRef.current);
              setIsTimerRunning(false);
              return 0;
            }
            return prev - 1;
          });
        }
      }, 1000);
    }

    return () => clearInterval(timerRef.current);
  }, [isTimerRunning, gameMode, fen]);

  // Compute depth based on ELO difficulty slider
  const getSearchDepth = useCallback(() => {
    // Difficulty: 1 (depth 5), 2 (depth 8), 3 (depth 11), 4 (depth 14), 5 (depth 17)
    return 5 + (difficulty - 1) * 3;
  }, [difficulty]);

  // Fallback Chess Evaluation (material count)
  const getFallbackEvaluation = (gameObj) => {
    const valMap = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
    let score = 0;
    
    // Scan board
    const board = gameObj.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (piece) {
          const value = valMap[piece.type] || 0;
          if (piece.color === 'w') {
            score += value;
          } else {
            score -= value;
          }
        }
      }
    }
    
    // Add minor position bias for center control
    const centerSquares = ['d4', 'd5', 'e4', 'e5'];
    centerSquares.forEach(sq => {
      const piece = gameObj.get(sq);
      if (piece) {
        score += (piece.color === 'w' ? 0.25 : -0.25);
      }
    });

    return score;
  };

  // Determine Move Quality Categorization based on evaluation change
  const computeCategorization = (prevEval, newEval, isWhiteTurn, isEarlyGame, moveSan) => {
    // If it's a book opening move (approx first 6 plies)
    if (isEarlyGame && ['e4', 'e5', 'd4', 'd5', 'Nf3', 'Nc6', 'c4', 'e6', 'Nf6', 'c5', 'g3'].includes(moveSan)) {
      return 'book';
    }

    // Evaluation change from perspective of the moving player
    // A loss means the advantage decreased (score became worse)
    const scoreDiff = isWhiteTurn ? (prevEval - newEval) : (newEval - prevEval);

    // Sacrifice check: if a piece was captured but evaluation went up or stayed same
    const isCapture = moveSan.includes('x');
    
    if (scoreDiff <= -1.0 && isCapture) {
      return 'brilliant'; // SACRIFICE THAT GAINS ADVANTAGE
    }
    
    if (scoreDiff <= 0.05) {
      // Little to no loss
      return Math.random() < 0.3 ? 'best' : 'excellent';
    } else if (scoreDiff <= 0.25) {
      return 'good';
    } else if (scoreDiff <= 0.6) {
      return 'inaccuracy';
    } else if (scoreDiff <= 1.5) {
      return 'mistake';
    } else {
      return 'blunder';
    }
  };

  // Fetch Evaluation for a specific FEN
  const evaluatePosition = useCallback(async (targetFen, prevScoreVal, isWhiteTurn, moveSan) => {
    const isEarly = history.length < 6;
    const depth = getSearchDepth();
    
    try {
      const response = await fetch(`/api/game/evaluate?fen=${encodeURIComponent(targetFen)}&depth=${depth}`);
      if (!response.ok) throw new Error('API unreachable');
      const data = await response.json();
      
      // Parse Evals
      const finalScore = data.score;
      const bestMove = data.best_move;
      
      // Determine categorization
      const category = data.categorization || computeCategorization(prevScoreVal, finalScore, isWhiteTurn, isEarly, moveSan);

      return { score: finalScore, bestMove, categorization: category };
    } catch (e) {
      // Graceful fallback
      const tempGame = new Chess(targetFen);
      const finalScore = getFallbackEvaluation(tempGame);
      
      // Get random legal move
      const moves = tempGame.moves();
      const bestMove = moves[Math.floor(Math.random() * moves.length)] || '';
      
      const category = computeCategorization(prevScoreVal, finalScore, isWhiteTurn, isEarly, moveSan);

      return { score: finalScore, bestMove, categorization: category };
    }
  }, [getSearchDepth, history.length]);

  // Reset Game
  const handleResetGame = useCallback((customFen) => {
    const targetFen = customFen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    
    liveGame.current.load(targetFen);
    setFen(targetFen);
    setHistory([]);
    setActiveMoveIndex(null);
    setEvalScore(0.0);
    setIsThinking(false);
    setHintMove(null);
    setAiThought(null);
    setSidebarTab('moves');
    
    // Reset clocks
    setWhiteTime(timeControl);
    setBlackTime(timeControl);
    setIsTimerRunning(false);
  }, [timeControl]);

  // Check Game State Status
  const getGameResultLabel = () => {
    const game = liveGame.current;
    
    // Time out checks
    if (whiteTime === 0) return { type: 'loss', text: 'Black wins on time!' };
    if (blackTime === 0) return { type: 'win', text: 'White wins on time!' };

    if (game.isGameOver()) {
      if (game.isCheckmate()) {
        const winner = game.turn() === 'w' ? 'Black' : 'White';
        const isPlayerWinner = (winner === 'White' && boardOrientation === 'white') || 
                              (winner === 'Black' && boardOrientation === 'black');
        return {
          type: isPlayerWinner ? 'win' : 'loss',
          text: `Checkmate! ${winner} wins!`
        };
      }
      if (game.isDraw()) {
        let drawReason = 'Draw';
        if (game.isStalemate()) drawReason = 'Stalemate';
        else if (game.isThreefoldRepetition()) drawReason = 'Draw by repetition';
        else if (game.isInsufficientMaterial()) drawReason = 'Draw by insufficient material';
        return { type: 'draw', text: drawReason };
      }
    }
    return null;
  };

  // Sound playing helper
  const playChessSound = useCallback((move) => {
    if (isMuted) return;
    if (liveGame.current.isGameOver()) {
      playSound('gameover');
    } else if (liveGame.current.inCheck()) {
      playSound('check');
    } else if (move && (move.captured || move.flags?.includes('c') || move.flags?.includes('e'))) {
      playSound('capture');
    } else {
      playSound('move');
    }
  }, [isMuted]);

  // Perform opponent turn (AI / Engine)
  const triggerOpponentMove = useCallback(async (currentFen, currentHistory) => {
    setIsThinking(true);
    setHintMove(null);

    const opponentColor = liveGame.current.turn(); // 'w' or 'b'
    const prevEval = evalScore;

    if (gameMode === 'llm') {
      // 1. CALL GEMINI AI
      try {
        const response = await fetch('/api/game/move/llm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fen: currentFen,
            history: currentHistory.map(m => m.san),
            personality: aiPersonality
          })
        });

        if (!response.ok) throw new Error('LLM API failure');
        
        const data = await response.json();
        const opponentMoveSan = data.move;
        const thoughts = data.thought_process;

        // Apply to chess
        const moveResult = liveGame.current.move(opponentMoveSan);
        if (moveResult) {
          playChessSound(moveResult);
          const nextFen = liveGame.current.fen();
          setAiThought(thoughts);
          
          // Get evaluation for AI move
          const evalResult = await evaluatePosition(nextFen, prevEval, opponentColor === 'w', moveResult.san);
          
          const newMoveObj = {
            san: moveResult.san,
            from: moveResult.from,
            to: moveResult.to,
            categorization: evalResult.categorization,
            score: evalResult.score,
            thought: thoughts
          };

          setHistory(prev => [...prev, newMoveObj]);
          setEvalScore(evalResult.score);
          setFen(nextFen);
        }
      } catch (e) {
        // FALLBACK: Simulate LLM
        await new Promise(r => setTimeout(r, 2000));
        
        const moves = liveGame.current.moves({ verbose: true });
        if (moves.length > 0) {
          // Select logical looking move (captures preferred)
          const captures = moves.filter(m => m.captured);
          const chosenMove = captures.length > 0 
            ? captures[Math.floor(Math.random() * captures.length)] 
            : moves[Math.floor(Math.random() * moves.length)];
            
          const moveResult = liveGame.current.move(chosenMove.san);
          if (moveResult) {
            playChessSound(moveResult);
            const nextFen = liveGame.current.fen();
            const thoughts = FALLBACK_THOUGHTS[Math.floor(Math.random() * FALLBACK_THOUGHTS.length)];
            setAiThought(thoughts);
            
            const evalResult = await evaluatePosition(nextFen, prevEval, opponentColor === 'w', moveResult.san);
            
            const newMoveObj = {
              san: moveResult.san,
              from: moveResult.from,
              to: moveResult.to,
              categorization: evalResult.categorization,
              score: evalResult.score,
              thought: thoughts
            };

            setHistory(prev => [...prev, newMoveObj]);
            setEvalScore(evalResult.score);
            setFen(nextFen);
          }
        }
      }
    } else if (gameMode === 'engine') {
      // 2. STOCKFISH ENGINE TURN
      // We retrieve engine's best move from evaluate endpoint
      const depth = getSearchDepth();
      try {
        const response = await fetch(`/api/game/evaluate?fen=${encodeURIComponent(currentFen)}&depth=${depth}`);
        if (!response.ok) throw new Error('API failure');
        
        const data = await response.json();
        const bestMoveUCI = data.best_move; // Coordinate form like 'e2e4' or SAN

        // Apply engine move
        const moveResult = liveGame.current.move(bestMoveUCI);
        if (moveResult) {
          playChessSound(moveResult);
          const nextFen = liveGame.current.fen();
          
          // Re-evaluate positions
          const evalResult = await evaluatePosition(nextFen, prevEval, opponentColor === 'w', moveResult.san);
          
          const newMoveObj = {
            san: moveResult.san,
            from: moveResult.from,
            to: moveResult.to,
            categorization: 'best', // Engine plays best move by definition
            score: evalResult.score,
            thought: 'Calculated using optimal Stockfish search patterns.'
          };

          setHistory(prev => [...prev, newMoveObj]);
          setEvalScore(evalResult.score);
          setFen(nextFen);
        }
      } catch (err) {
        // Fallback for engine offline
        await new Promise(r => setTimeout(r, 600));
        const moves = liveGame.current.moves({ verbose: true });
        if (moves.length > 0) {
          const chosenMove = moves[Math.floor(Math.random() * moves.length)];
          const moveResult = liveGame.current.move(chosenMove.san);
          if (moveResult) {
            playChessSound(moveResult);
            const nextFen = liveGame.current.fen();
            const evalResult = await evaluatePosition(nextFen, prevEval, opponentColor === 'w', moveResult.san);
            
            const newMoveObj = {
              san: moveResult.san,
              from: moveResult.from,
              to: moveResult.to,
              categorization: 'good',
              score: evalResult.score,
              thought: 'Played secondary fallback path.'
            };

            setHistory(prev => [...prev, newMoveObj]);
            setEvalScore(evalResult.score);
            setFen(nextFen);
          }
        }
      }
    }
    
    setIsThinking(false);
  }, [gameMode, evalScore, evaluatePosition, getSearchDepth, playChessSound, aiPersonality]);

  // Handle move made by human player
  const handlePlayerMove = useCallback(async (moveResult) => {
    // Start clocks if not running
    if (!isTimerRunning) {
      setIsTimerRunning(true);
    }
    
    // Apply move to authoritative game engine ref
    const actualMove = liveGame.current.move({
      from: moveResult.from,
      to: moveResult.to,
      promotion: moveResult.promotion || 'q'
    });
    if (!actualMove) return;

    playChessSound(actualMove);

    const movingColor = actualMove.color; // 'w' or 'b'
    const prevEval = evalScore;

    // Temporary FEN for evaluating
    const nextFen = liveGame.current.fen();
    
    // Trigger evaluation in loading bar
    setFen(nextFen);
    
    // Evaluate move quality
    const evalResult = await evaluatePosition(nextFen, prevEval, movingColor === 'w', moveResult.san);
    
    const newMoveObj = {
      san: moveResult.san,
      from: moveResult.from,
      to: moveResult.to,
      categorization: evalResult.categorization,
      score: evalResult.score,
      thought: null
    };

    const updatedHistory = [...history, newMoveObj];
    setHistory(updatedHistory);
    setEvalScore(evalResult.score);

    // If sandbox, do not trigger opponent move, just let user play
    if (gameMode === 'sandbox') return;

    // Wait and trigger opponent move if game not over
    if (!liveGame.current.isGameOver()) {
      triggerOpponentMove(nextFen, updatedHistory);
    }
  }, [history, gameMode, evalScore, isTimerRunning, evaluatePosition, triggerOpponentMove, playChessSound]);

  // Request engine hint for next best move
  const handleGetHint = async () => {
    if (isThinking) return;
    
    setIsThinking(true);
    const currentFen = liveGame.current.fen();
    const depth = getSearchDepth();
    
    try {
      const response = await fetch(`/api/game/evaluate?fen=${encodeURIComponent(currentFen)}&depth=${depth}`);
      if (!response.ok) throw new Error('Hint API failure');
      
      const data = await response.json();
      const bestMoveStr = data.best_move; // coordinate format (e.g. e2e4) or SAN
      
      // Convert UCI move (e.g. 'e2e4') to from/to squares
      if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(bestMoveStr)) {
        setHintMove({
          from: bestMoveStr.substring(0, 2),
          to: bestMoveStr.substring(2, 4)
        });
      } else {
        // Find matching legal move to resolve from/to coordinates
        const moves = liveGame.current.moves({ verbose: true });
        const match = moves.find(m => m.san === bestMoveStr || m.lan === bestMoveStr);
        if (match) {
          setHintMove({ from: match.from, to: match.to });
        }
      }
    } catch (e) {
      // Fallback hint: show any legal move
      const moves = liveGame.current.moves({ verbose: true });
      if (moves.length > 0) {
        const randMove = moves[0];
        setHintMove({ from: randMove.from, to: randMove.to });
      }
    } finally {
      setIsThinking(false);
    }
  };

  // Navigating historical moves
  const handleSelectMove = (index) => {
    setActiveMoveIndex(index);
    if (index !== null) {
      // Show thoughts of that move if available
      setAiThought(history[index].thought || null);
    }
  };

  // Reset/Resume from historical view
  const handleResumeLiveGame = () => {
    setActiveMoveIndex(null);
    // Find thoughts of the last move in history if it exists
    if (history.length > 0) {
      setAiThought(history[history.length - 1].thought || null);
    } else {
      setAiThought(null);
    }
  };

  // Compute FEN to show on board based on active move index
  const getDisplayedFen = () => {
    if (activeMoveIndex === null || history.length === 0) {
      return fen;
    }
    
    // Recalculate board state at specified index
    const boardReconstruction = new Chess();
    for (let i = 0; i <= activeMoveIndex; i++) {
      if (history[i]) {
        try {
          boardReconstruction.move(history[i].san);
        } catch (e) {
          break;
        }
      }
    }
    return boardReconstruction.fen();
  };

  // Copy current FEN to clipboard
  const handleCopyFen = () => {
    navigator.clipboard.writeText(liveGame.current.fen());
    alert('Current FEN copied to clipboard!');
  };

  // Copy PGN to clipboard
  const handleCopyPgn = () => {
    const temp = new Chess();
    for (let move of history) {
      try {
        temp.move(move.san);
      } catch (e) {
        break;
      }
    }
    navigator.clipboard.writeText(temp.pgn());
    alert('Game PGN copied to clipboard!');
  };

  // Load custom FEN position
  const handleLoadFen = () => {
    if (!inputFen.trim()) return;
    try {
      const testChess = new Chess(inputFen.trim());
      handleResetGame(inputFen.trim());
      setInputFen('');
      setShowToolbar(false);
    } catch (e) {
      alert('Invalid FEN string. Please verify and try again.');
    }
  };

  // Load imported board FEN
  const handleLoadImportedFen = (importedFen) => {
    handleResetGame(importedFen);
  };

  // Handle changing game mode
  const handleModeChange = (mode) => {
    setGameMode(mode);
    handleResetGame();
  };

  // Handle changing time control
  const handleTimeControlChange = (seconds) => {
    setTimeControl(seconds);
    setWhiteTime(seconds);
    setBlackTime(seconds);
    setIsTimerRunning(false);
  };

  const gameResult = getGameResultLabel();
  const lastMoveObj = history.length > 0 ? history[history.length - 1] : null;
  const isViewingHistory = activeMoveIndex !== null;

  return (
    <div className="app-container">
      {/* Premium Dashboard Header */}
      <header className="app-header">
        <div className="logo-section">
          <h1>♟️ AI Chess Studio</h1>
          <p>Play Gemini LLM, analyze with Stockfish, or scan boards via CV</p>
        </div>
        <div className="header-controls">
          <button 
            className={`mute-btn ${isMuted ? 'muted' : ''}`}
            onClick={() => setIsMuted(!isMuted)}
            title={isMuted ? "Unmute Sound" : "Mute Sound"}
          >
            {isMuted ? '🔇' : '🔊'}
          </button>
          <div className="status-badge" title={isBackendOnline ? "Connected to backend APIs" : "Backend offline - running in fallback mode"}>
            <span className={`status-dot ${isBackendOnline ? 'online' : 'offline'}`} />
            <span>{isBackendOnline ? 'APIs Active' : 'APIs Simulated'}</span>
          </div>
        </div>
      </header>

      {/* Game Result Banner */}
      {gameResult && (
        <div className={`game-status-banner ${gameResult.type}`}>
          🏆 <strong>Game Over:</strong> {gameResult.text}
          <button className="resume-btn" style={{ marginLeft: '12px' }} onClick={() => handleResetGame()}>
            Play Again
          </button>
        </div>
      )}

      {/* Main Grid View */}
      <main className="dashboard-grid">
        
        {/* Left Side: EvalBar & Board Row */}
        <div className="board-column">
          {/* Top Clock Bar */}
          <div className="game-info-panel">
            <div className={`player-info black`}>
              <div className="player-avatar">B</div>
              <span>{gameMode === 'llm' ? 'Gemini AI' : gameMode === 'engine' ? 'Stockfish Engine' : 'Opponent'}</span>
            </div>
            <div className={`game-timer ${blackTime < 60 && isTimerRunning ? 'low-time' : ''}`}>
              {formatTime(blackTime)}
            </div>
          </div>

          <div className="board-layout-row">
            {/* Visual evaluation bar */}
            <EvalBar score={evalScore} isThinking={isThinking} />

            {/* Chess board rendering */}
            <ChessBoard
              fen={getDisplayedFen()}
              onMove={handlePlayerMove}
              gameMode={gameMode}
              boardOrientation={boardOrientation}
              setBoardOrientation={setBoardOrientation}
              lastMove={lastMoveObj}
              hintMove={hintMove}
              isThinking={isThinking || isViewingHistory}
              onReset={() => handleResetGame()}
            />
          </div>

          {/* Bottom Clock Bar */}
          <div className="game-info-panel">
            <div className="player-info white">
              <div className="player-avatar">W</div>
              <span>Player (You)</span>
            </div>
            <div className={`game-timer ${whiteTime < 60 && isTimerRunning ? 'low-time' : ''}`}>
              {formatTime(whiteTime)}
            </div>
          </div>

          {/* Read Only Warning for History browsing */}
          {isViewingHistory && (
            <div className="history-warning-banner">
              <p>🔍 Viewing move {activeMoveIndex + 1} position. The board is in read-only analysis.</p>
              <button className="resume-btn" onClick={handleResumeLiveGame}>
                Return to Live Game
              </button>
            </div>
          )}
        </div>

        {/* Right Side: Control Panels & Move History */}
        <div className="sidebar-column">
          
          {/* Interactive Controls Hub */}
          <section className="control-hub">
            <h3 className="hub-title">Game Controls</h3>
            
            {/* Mode selection */}
            <div className="mode-tabs">
              <button 
                className={`tab-btn ${gameMode === 'llm' ? 'active' : ''}`}
                onClick={() => handleModeChange('llm')}
                title="Play against Gemini Large Language Model"
              >
                🤖 Play LLM
              </button>
              <button 
                className={`tab-btn ${gameMode === 'engine' ? 'active' : ''}`}
                onClick={() => handleModeChange('engine')}
                title="Play against Stockfish engine with ELO difficulty"
              >
                ⚙️ Play Engine
              </button>
              <button 
                className={`tab-btn ${gameMode === 'sandbox' ? 'active' : ''}`}
                onClick={() => handleModeChange('sandbox')}
                title="Freely move pieces for analysis"
              >
                🛠️ Sandbox
              </button>
            </div>

            {/* Configurable Details */}
            <div className="control-settings">
              {gameMode === 'engine' && (
                <div className="settings-group">
                  <label>Engine Strength (Difficulty):</label>
                  <div className="difficulty-slider-container">
                    <input 
                      type="range" 
                      min="1" 
                      max="5" 
                      className="difficulty-slider"
                      value={difficulty}
                      onChange={(e) => setDifficulty(parseInt(e.target.value))}
                    />
                    <span className="difficulty-label">
                      {difficulty === 1 ? 'Lv.1 (Easy)' : 
                       difficulty === 2 ? 'Lv.2' : 
                       difficulty === 3 ? 'Lv.3 (Mid)' : 
                       difficulty === 4 ? 'Lv.4' : 'Lv.5 (Pro)'}
                    </span>
                  </div>
                </div>
              )}

              {gameMode === 'llm' && (
                <div className="settings-group">
                  <label>AI Personality / Playstyle:</label>
                  <select 
                    className="personality-select"
                    value={aiPersonality}
                    onChange={(e) => setAiPersonality(e.target.value)}
                  >
                    <option value="balanced">⚖️ Balanced</option>
                    <option value="aggressive">⚔️ Aggressive</option>
                    <option value="defensive">🛡️ Defensive</option>
                    <option value="chaos">🌀 Chaos</option>
                    <option value="coach">🎓 Coach (Explains moves)</option>
                  </select>
                </div>
              )}

              {gameMode !== 'sandbox' && (
                <div className="settings-group">
                  <label>Clocks / Time Control:</label>
                  <div className="mode-tabs">
                    <button 
                      className={`tab-btn ${timeControl === 300 ? 'active' : ''}`}
                      onClick={() => handleTimeControlChange(300)}
                      disabled={isTimerRunning}
                    >
                      5 Min (Blitz)
                    </button>
                    <button 
                      className={`tab-btn ${timeControl === 600 ? 'active' : ''}`}
                      onClick={() => handleTimeControlChange(600)}
                      disabled={isTimerRunning}
                    >
                      10 Min (Rapid)
                    </button>
                    <button 
                      className={`tab-btn ${timeControl === 1800 ? 'active' : ''}`}
                      onClick={() => handleTimeControlChange(1800)}
                      disabled={isTimerRunning}
                    >
                      30 Min (Classical)
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Actions Board */}
            <div className="action-grid">
              <button 
                className="hub-btn success-action-btn"
                onClick={handleGetHint}
                disabled={isThinking || isViewingHistory}
                title="Get engine suggested move"
              >
                💡 Request Hint
              </button>
              <button 
                className="hub-btn"
                onClick={() => setIsUploadOpen(true)}
                title="Scan chessboard image using CV"
              >
                📷 Import Board
              </button>
              <button 
                className="hub-btn primary-action-btn"
                onClick={() => handleResetGame()}
                title="Reset game to start fresh"
              >
                🔄 New Game
              </button>
              <button 
                className="hub-btn"
                onClick={() => {
                  setIsTimerRunning(false);
                  alert(gameMode === 'sandbox' ? "Sandbox game ended." : "Game resigned! Opponent wins.");
                  handleResetGame();
                }}
                title="Resign active match"
              >
                🏳️ Resign
              </button>
            </div>

            {/* Share & Load Position Toolbar */}
            <div className="share-import-toolbar">
              <div className="toolbar-toggle-header" onClick={() => setShowToolbar(!showToolbar)}>
                <span>🔗 Share & Load Position</span>
                <span>{showToolbar ? '▲' : '▼'}</span>
              </div>
              {showToolbar && (
                <div className="toolbar-content">
                  <div className="share-row">
                    <button 
                      className="toolbar-btn" 
                      onClick={handleCopyFen}
                      title="Copy FEN to clipboard"
                    >
                      📋 Copy FEN
                    </button>
                    <button 
                      className="toolbar-btn" 
                      onClick={handleCopyPgn}
                      title="Copy PGN to clipboard"
                      disabled={history.length === 0}
                    >
                      📋 Copy PGN
                    </button>
                  </div>
                  <div className="import-row">
                    <input 
                      type="text" 
                      placeholder="Paste FEN here..." 
                      value={inputFen} 
                      onChange={(e) => setInputFen(e.target.value)}
                      className="fen-input"
                    />
                    <button 
                      className="toolbar-btn primary" 
                      onClick={handleLoadFen}
                    >
                      Load
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Advantage progression curve chart */}
          <EvalChart history={history} activeMoveIndex={activeMoveIndex} />

          {/* Sidebar Tab Switches */}
          <div className="sidebar-tabs-container">
            <button 
              className={`sidebar-tab-btn ${sidebarTab === 'moves' ? 'active' : ''}`}
              onClick={() => setSidebarTab('moves')}
            >
              📋 Moves
            </button>
            <button 
              className={`sidebar-tab-btn ${sidebarTab === 'review' ? 'active' : ''}`}
              onClick={() => setSidebarTab('review')}
            >
              📊 Game Review
            </button>
          </div>

          {/* Moves History or Game Review */}
          {sidebarTab === 'moves' ? (
            <MoveHistory
              history={history}
              activeMoveIndex={activeMoveIndex}
              onSelectMove={handleSelectMove}
              aiThought={aiThought}
            />
          ) : (
            <GameReview history={history} />
          )}
        </div>
      </main>

      {/* Upload & Edit FEN modal */}
      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onLoadBoard={handleLoadImportedFen}
      />
    </div>
  );
}
