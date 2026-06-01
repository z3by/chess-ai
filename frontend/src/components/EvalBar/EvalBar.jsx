import React, { useMemo } from 'react';
import './EvalBar.css';

export default function EvalBar({ score, isThinking }) {
  // Score can be a number (e.g. 1.5, -0.8) or a string for mate (e.g. 'M4', '-M2')
  
  const { whitePercentage, labelText, isWhiteAdvantage } = useMemo(() => {
    let whitePct = 50;
    let label = '0.0';
    let isWhiteAdv = true;

    if (score === undefined || score === null) {
      return { whitePercentage: 50, labelText: '0.0', isWhiteAdvantage: true };
    }

    if (typeof score === 'string') {
      const upperScore = score.toUpperCase();
      if (upperScore.startsWith('M')) {
        whitePct = 100;
        label = upperScore;
        isWhiteAdv = true;
      } else if (upperScore.startsWith('-M')) {
        whitePct = 0;
        label = upperScore.replace('-', '');
        isWhiteAdv = false;
      } else {
        // Fallback for parsing numbers sent as string
        const parsed = parseFloat(score);
        if (!isNaN(parsed)) {
          isWhiteAdv = parsed >= 0;
          label = isWhiteAdv ? `+${parsed.toFixed(1)}` : parsed.toFixed(1);
          // Clamp score between -10 and +10 for visual representation
          const clamped = Math.max(-10, Math.min(10, parsed));
          whitePct = ((clamped + 10) / 20) * 100;
        }
      }
    } else if (typeof score === 'number') {
      isWhiteAdv = score >= 0;
      label = isWhiteAdv ? `+${score.toFixed(1)}` : score.toFixed(1);
      // Clamp score between -10 and +10 for visual representation
      const clamped = Math.max(-10, Math.min(10, score));
      whitePct = ((clamped + 10) / 20) * 100;
    }

    return {
      whitePercentage: whitePct,
      labelText: label,
      isWhiteAdvantage: isWhiteAdv
    };
  }, [score]);

  // Black percentage is the remainder
  const blackHeight = 100 - whitePercentage;

  return (
    <div className={`eval-bar-container ${isThinking ? 'eval-thinking' : ''}`}>
      {/* Black's section of the bar (top) */}
      <div 
        className="eval-bar-black" 
        style={{ height: `${blackHeight}%` }}
      >
        {!isWhiteAdvantage && whitePercentage < 85 && (
          <span className="eval-bar-label black-text">{labelText}</span>
        )}
      </div>

      {/* White's section of the bar (bottom) */}
      <div 
        className="eval-bar-white" 
        style={{ height: `${whitePercentage}%` }}
      >
        {isWhiteAdvantage && whitePercentage > 15 && (
          <span className="eval-bar-label white-text">{labelText}</span>
        )}
      </div>

      {/* Edge cases where score is close to the borders */}
      {(whitePercentage <= 15) && (
        <span className="eval-bar-label-floating floating-black">{labelText}</span>
      )}
      {(whitePercentage >= 85) && (
        <span className="eval-bar-label-floating floating-white">{labelText}</span>
      )}
    </div>
  );
}
