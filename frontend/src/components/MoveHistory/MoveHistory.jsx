import React, { useRef, useEffect } from 'react';
import './MoveHistory.css';

export const CATEGORIES = {
  brilliant: { label: 'Brilliant', emoji: '🌟', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.15)', border: '#38bdf8' },
  best: { label: 'Best', emoji: '🏆', color: '#22c55e', bg: 'rgba(34, 197, 94, 0.15)', border: '#22c55e' },
  excellent: { label: 'Excellent', emoji: '👍', color: '#4ade80', bg: 'rgba(74, 222, 128, 0.12)', border: '#4ade80' },
  good: { label: 'Good', emoji: '✔️', color: '#9ca3af', bg: 'rgba(156, 163, 175, 0.12)', border: '#9ca3af' },
  book: { label: 'Book', emoji: '📖', color: '#b45309', bg: 'rgba(180, 83, 9, 0.15)', border: '#b45309' },
  inaccuracy: { label: 'Inaccuracy', emoji: '⏱️', color: '#eab308', bg: 'rgba(234, 179, 8, 0.15)', border: '#eab308' },
  mistake: { label: 'Mistake', emoji: '❓', color: '#f97316', bg: 'rgba(249, 115, 22, 0.15)', border: '#f97316' },
  blunder: { label: 'Blunder', emoji: '❌', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.15)', border: '#ef4444' },
  missed_win: { label: 'Missed Win', emoji: '🤦‍♂️', color: '#c084fc', bg: 'rgba(192, 132, 252, 0.15)', border: '#c084fc' }
};

export default function MoveHistory({ history, activeMoveIndex, onSelectMove, aiThought }) {
  const listContainerRef = useRef(null);

  // Group history into pairs for turn lines
  const turns = [];
  for (let i = 0; i < history.length; i += 2) {
    turns.push({
      turnNum: Math.floor(i / 2) + 1,
      white: history[i],
      whiteIdx: i,
      black: history[i + 1],
      blackIdx: i + 1
    });
  }

  // Scroll to bottom of the container when new moves are added
  useEffect(() => {
    if (listContainerRef.current) {
      listContainerRef.current.scrollTo({
        top: listContainerRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [history]);

  const renderBadge = (categorization) => {
    if (!categorization) return null;
    const cat = CATEGORIES[categorization.toLowerCase()];
    if (!cat) return null;

    return (
      <span 
        className="move-badge" 
        style={{ 
          color: cat.color, 
          backgroundColor: cat.bg, 
          borderColor: cat.border 
        }}
        title={cat.label}
      >
        {cat.emoji}
      </span>
    );
  };

  return (
    <div className="move-history-container">
      <div className="history-header">
        <h3>Move History</h3>
      </div>

      <div className="moves-list-wrapper" ref={listContainerRef}>
        {turns.length === 0 ? (
          <div className="empty-history">
            <p>No moves made yet.</p>
            <p className="subtitle">Start playing to see move history and analysis.</p>
          </div>
        ) : (
          <div className="moves-grid">
            {turns.map((turn) => (
              <div key={turn.turnNum} className="turn-row">
                <span className="turn-number">{turn.turnNum}.</span>
                
                {/* White Move */}
                <div 
                  className={`move-cell ${activeMoveIndex === turn.whiteIdx ? 'active-move' : ''}`}
                  onClick={() => onSelectMove(turn.whiteIdx)}
                >
                  <span className="move-notation">{turn.white.san}</span>
                  {renderBadge(turn.white.categorization)}
                </div>

                {/* Black Move */}
                {turn.black ? (
                  <div 
                    className={`move-cell ${activeMoveIndex === turn.blackIdx ? 'active-move' : ''}`}
                    onClick={() => onSelectMove(turn.blackIdx)}
                  >
                    <span className="move-notation">{turn.black.san}</span>
                    {renderBadge(turn.black.categorization)}
                  </div>
                ) : (
                  <div className="move-cell empty"></div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* AI Thought Process Panel */}
      {aiThought && (
        <div className="ai-thought-panel">
          <div className="thought-header">
            <span className="thought-sparkle">✨</span>
            <h4>Gemini AI Thought Process</h4>
          </div>
          <div className="thought-body">
            <p>{aiThought}</p>
          </div>
        </div>
      )}
    </div>
  );
}
