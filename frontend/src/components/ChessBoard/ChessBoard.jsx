import React, { useState, useEffect, useMemo } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import './ChessBoard.css';

export const BOARD_THEMES = {
  glass: {
    id: 'glass',
    name: 'Glassmorphism',
    dark: { backgroundColor: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(8px)' },
    light: { backgroundColor: 'rgba(255, 255, 255, 0.12)', backdropFilter: 'blur(8px)' },
    boardWrapperStyle: {
      borderRadius: '16px',
      overflow: 'hidden',
      border: '1px solid rgba(255, 255, 255, 0.15)',
      boxShadow: '0 12px 40px 0 rgba(0, 0, 0, 0.5)',
      background: 'rgba(30, 41, 59, 0.3)',
    }
  },
  classic: {
    id: 'classic',
    name: 'Classic Blue',
    dark: { backgroundColor: '#4b7399' },
    light: { backgroundColor: '#eae9d2' },
    boardWrapperStyle: {
      borderRadius: '8px',
      overflow: 'hidden',
      boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.3)',
    }
  },
  wood: {
    id: 'wood',
    name: 'Woodland',
    dark: { backgroundColor: '#b58863' },
    light: { backgroundColor: '#f0d9b5' },
    boardWrapperStyle: {
      borderRadius: '8px',
      overflow: 'hidden',
      boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.3)',
    }
  },
  neon: {
    id: 'neon',
    name: 'Neon Midnight',
    dark: { backgroundColor: '#090d16' },
    light: { backgroundColor: '#1e293b' },
    boardWrapperStyle: {
      borderRadius: '12px',
      overflow: 'hidden',
      border: '2px solid #a855f7',
      boxShadow: '0 0 25px rgba(168, 85, 247, 0.4)',
    }
  }
};

export default function ChessBoard({ 
  fen, 
  onMove, 
  gameMode, 
  boardOrientation, 
  setBoardOrientation,
  lastMove,
  hintMove,
  isThinking,
  onReset
}) {
  const [activeTheme, setActiveTheme] = useState('glass');
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [optionSquares, setOptionSquares] = useState({});
  const [pendingPromotion, setPendingPromotion] = useState(null); // { from, to, color }

  // Construct game instance for move checking
  const game = useMemo(() => new Chess(fen), [fen]);

  // Reset selected squares when FEN changes
  useEffect(() => {
    setSelectedSquare(null);
    setOptionSquares({});
  }, [fen]);

  // Find valid moves for selected square
  const getMoveOptions = (square) => {
    const moves = game.moves({
      square: square,
      verbose: true
    });
    
    if (moves.length === 0) {
      setOptionSquares({});
      return false;
    }

    const newSquares = {};
    moves.forEach((move) => {
      newSquares[move.to] = {
        background:
          game.get(move.to) && game.get(move.to).color !== game.get(square).color
            ? 'radial-gradient(circle, rgba(239, 68, 68, 0.6) 20%, transparent 25%)' // Red indicator for captures
            : 'radial-gradient(circle, rgba(168, 85, 247, 0.5) 20%, transparent 25%)', // Purple for regular moves
      };
    });
    
    setOptionSquares(newSquares);
    return true;
  };

  // Handle click on square
  const onSquareClick = (squareData) => {
    const square = typeof squareData === 'object' ? squareData.square : squareData;
    console.log("onSquareClick triggered for:", square);
    // If it's AI turn or pending promotion, block interactions
    if (isThinking || pendingPromotion) return;

    // Sandbox lets everyone move. Otherwise, restrict based on orientation
    if (gameMode !== 'sandbox') {
      const turn = game.turn();
      const allowedColor = boardOrientation === 'white' ? 'w' : 'b';
      if (turn !== allowedColor) return;
    }

    // Try to perform a move if an option square is clicked
    if (selectedSquare && optionSquares[square]) {
      const moveSuccess = makeMove(selectedSquare, square);
      if (moveSuccess) return;
    }

    // Select piece and find option squares
    const piece = game.get(square);
    if (piece) {
      // Sandbox: can click any. Non-sandbox: only your own color
      if (gameMode !== 'sandbox') {
        const allowedColor = boardOrientation === 'white' ? 'w' : 'b';
        if (piece.color !== allowedColor) {
          setSelectedSquare(null);
          setOptionSquares({});
          return;
        }
      }

      setSelectedSquare(square);
      getMoveOptions(square);
    } else {
      setSelectedSquare(null);
      setOptionSquares({});
    }
  };

  const makeMove = (sourceSquare, targetSquare, promotionPiece = null) => {
    try {
      // Check if this move is a pawn promotion and no promotion piece is selected yet
      if (!promotionPiece) {
        const moves = game.moves({ square: sourceSquare, verbose: true });
        const promoMove = moves.find(m => m.to === targetSquare && m.flags.includes('p'));
        
        if (promoMove) {
          setPendingPromotion({
            from: sourceSquare,
            to: targetSquare,
            color: game.turn() // 'w' or 'b'
          });
          return false;
        }
      }

      const move = game.move({
        from: sourceSquare,
        to: targetSquare,
        promotion: promotionPiece || 'q'
      });

      if (move) {
        onMove(move);
        setSelectedSquare(null);
        setOptionSquares({});
        setPendingPromotion(null);
        return true;
      }
    } catch (e) {
      console.error("makeMove error:", e);
      // Invalid move
    }
    return false;
  };

  const onPieceDrop = (sourceSquare, targetSquare) => {
    if (isThinking || pendingPromotion) return false;
    
    // Validate turn in non-sandbox mode
    if (gameMode !== 'sandbox') {
      const turn = game.turn();
      const allowedColor = boardOrientation === 'white' ? 'w' : 'b';
      if (turn !== allowedColor) return false;
    }

    return makeMove(sourceSquare, targetSquare);
  };

  // Build styling for board squares
  const squareStyles = useMemo(() => {
    const styles = {};

    // 1. Highlight last move (from & to)
    if (lastMove && lastMove.from && lastMove.to) {
      styles[lastMove.from] = {
        backgroundColor: 'rgba(168, 85, 247, 0.2)',
      };
      styles[lastMove.to] = {
        backgroundColor: 'rgba(168, 85, 247, 0.35)',
        boxShadow: 'inset 0 0 8px rgba(168, 85, 247, 0.6)',
      };
    }

    // 2. Highlight selected square
    if (selectedSquare) {
      styles[selectedSquare] = {
        backgroundColor: 'rgba(234, 179, 8, 0.3)', // Soft gold
      };
    }

    // 3. Highlight AI/Engine hint move
    if (hintMove && hintMove.from && hintMove.to) {
      styles[hintMove.from] = {
        backgroundColor: 'rgba(34, 197, 94, 0.25)', // Soft green outline
        boxShadow: 'inset 0 0 10px rgba(34, 197, 94, 0.8)',
      };
      styles[hintMove.to] = {
        backgroundColor: 'rgba(34, 197, 94, 0.4)',
        boxShadow: 'inset 0 0 12px rgba(34, 197, 94, 1)',
      };
    }

    // 4. Highlight option squares (valid moves)
    Object.keys(optionSquares).forEach((square) => {
      styles[square] = {
        ...styles[square],
        background: optionSquares[square].background,
        borderRadius: '50%',
      };
    });

    return styles;
  }, [lastMove, selectedSquare, optionSquares, hintMove]);

  const currentTheme = BOARD_THEMES[activeTheme];

  return (
    <div className="chessboard-container">
      {/* Board Controls Panel */}
      <div className="board-header">
        <div className="theme-selector">
          <label>Theme: </label>
          <select value={activeTheme} onChange={(e) => setActiveTheme(e.target.value)}>
            {Object.values(BOARD_THEMES).map((theme) => (
              <option key={theme.id} value={theme.id}>
                {theme.name}
              </option>
            ))}
          </select>
        </div>
        <div className="board-actions">
          <button 
            className="action-btn text-btn" 
            onClick={() => setBoardOrientation(prev => prev === 'white' ? 'black' : 'white')}
            title="Flip Board View"
          >
            🔄 Flip Board
          </button>
          <button className="action-btn text-btn danger-btn" onClick={onReset} title="Reset Game">
            🗑️ Reset
          </button>
        </div>
      </div>

      {/* Actual Chessboard Wrapper */}
      <div className="board-wrapper" style={currentTheme.boardWrapperStyle}>
        <Chessboard
          options={{
            position: fen,
            onPieceDrop: ({ piece, sourceSquare, targetSquare }) => onPieceDrop(sourceSquare, targetSquare),
            onSquareClick: (squareData) => onSquareClick(squareData),
            boardOrientation: boardOrientation,
            darkSquareStyle: currentTheme.dark,
            lightSquareStyle: currentTheme.light,
            squareStyles: squareStyles,
            animationDurationInMs: 250,
            allowDragging: !isThinking
          }}
        />

        {pendingPromotion && (
          <div className="promotion-overlay">
            <div className="promotion-modal">
              <h4>Promote Pawn</h4>
              <div className="promotion-buttons">
                {['q', 'r', 'b', 'n'].map((pieceType) => {
                  const pieceSymbols = {
                    w: { q: '♕', r: '♖', b: '♗', n: '♘' },
                    b: { q: '♛', r: '♜', b: '♝', n: '♞' }
                  };
                  const symbol = pieceSymbols[pendingPromotion.color][pieceType];
                  return (
                    <button 
                      key={pieceType} 
                      className="promotion-piece-btn"
                      onClick={() => makeMove(pendingPromotion.from, pendingPromotion.to, pieceType)}
                    >
                      {symbol}
                    </button>
                  );
                })}
              </div>
              <button 
                className="cancel-promo-btn"
                onClick={() => setPendingPromotion(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
