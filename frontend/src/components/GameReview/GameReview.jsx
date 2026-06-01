import React from 'react';
import { CATEGORIES } from '../MoveHistory/MoveHistory';
import './GameReview.css';

const getCategoryWeight = (category) => {
  if (!category) return 85;
  switch (category.toLowerCase()) {
    case 'brilliant': return 100;
    case 'best': return 100;
    case 'excellent': return 95;
    case 'good': return 85;
    case 'book': return 100;
    case 'inaccuracy': return 65;
    case 'mistake': return 45;
    case 'blunder': return 15;
    case 'missed_win':
    case 'missed win':
      return 30;
    default: return 85;
  }
};

export default function GameReview({ history }) {
  const whiteMoves = history.filter((_, idx) => idx % 2 === 0);
  const blackMoves = history.filter((_, idx) => idx % 2 === 1);

  const calculateAccuracy = (moves) => {
    if (moves.length === 0) return 0;
    const totalWeight = moves.reduce((sum, m) => sum + getCategoryWeight(m.categorization), 0);
    return Math.round(totalWeight / moves.length);
  };

  const getCategoryCounts = (moves) => {
    const counts = {
      brilliant: 0,
      best: 0,
      excellent: 0,
      good: 0,
      book: 0,
      inaccuracy: 0,
      mistake: 0,
      blunder: 0,
      missed_win: 0
    };
    
    moves.forEach(m => {
      const cat = m.categorization ? m.categorization.toLowerCase() : 'good';
      const normalizedCat = cat === 'missed win' ? 'missed_win' : cat;
      if (counts[normalizedCat] !== undefined) {
        counts[normalizedCat]++;
      } else {
        counts.good++;
      }
    });
    
    return counts;
  };

  const whiteAccuracy = calculateAccuracy(whiteMoves);
  const blackAccuracy = calculateAccuracy(blackMoves);

  const whiteCounts = getCategoryCounts(whiteMoves);
  const blackCounts = getCategoryCounts(blackMoves);

  const getAccuracyColor = (score) => {
    if (score >= 90) return 'var(--success-green)';
    if (score >= 70) return 'var(--accent-cyan)';
    if (score >= 50) return '#eab308'; // yellow
    if (score >= 30) return '#f97316'; // orange
    return 'var(--danger-red)';
  };

  return (
    <div className="game-review-container">
      <div className="review-header">
        <h3>Game Analysis Review</h3>
      </div>

      {history.length === 0 ? (
        <div className="empty-review">
          <p>No review data available yet.</p>
          <p className="subtitle">Play a few moves to see game accuracy and move breakdown.</p>
        </div>
      ) : (
        <div className="review-content">
          {/* Accuracy Card Display */}
          <div className="accuracy-cards">
            <div className="accuracy-card white-card">
              <span className="player-label">🤍 White (You)</span>
              <div className="accuracy-value" style={{ color: getAccuracyColor(whiteAccuracy) }}>
                {whiteAccuracy}%
              </div>
              <div className="progress-bar-bg">
                <div 
                  className="progress-bar-fill" 
                  style={{ 
                    width: `${whiteAccuracy}%`, 
                    backgroundColor: getAccuracyColor(whiteAccuracy) 
                  }}
                />
              </div>
              <span className="moves-count">{whiteMoves.length} moves</span>
            </div>

            <div className="accuracy-card black-card">
              <span className="player-label">🖤 Black (AI)</span>
              <div className="accuracy-value" style={{ color: getAccuracyColor(blackAccuracy) }}>
                {blackAccuracy}%
              </div>
              <div className="progress-bar-bg">
                <div 
                  className="progress-bar-fill" 
                  style={{ 
                    width: `${blackAccuracy}%`, 
                    backgroundColor: getAccuracyColor(blackAccuracy) 
                  }}
                />
              </div>
              <span className="moves-count">{blackMoves.length} moves</span>
            </div>
          </div>

          {/* Breakdown Table */}
          <div className="breakdown-table-wrapper">
            <table className="breakdown-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th className="text-center">W</th>
                  <th className="text-center">B</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(CATEGORIES).map(([key, cat]) => {
                  const wVal = whiteCounts[key] || 0;
                  const bVal = blackCounts[key] || 0;
                  // Skip row if both are 0 to keep UI clean and focused
                  if (wVal === 0 && bVal === 0) return null;

                  return (
                    <tr key={key} className="breakdown-row">
                      <td className="category-cell">
                        <span 
                          className="category-dot" 
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="category-emoji">{cat.emoji}</span>
                        <span className="category-label">{cat.label}</span>
                      </td>
                      <td className={`text-center count-cell ${wVal > 0 ? 'has-count' : ''}`}>
                        {wVal}
                      </td>
                      <td className={`text-center count-cell ${bVal > 0 ? 'has-count' : ''}`}>
                        {bVal}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
