import React, { useRef, useEffect } from 'react';
import './EvalChart.css';

export default function EvalChart({ history, activeMoveIndex }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas sizes based on actual client bounding box (retina support)
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = 120 * dpr; // Fixed height in dpr units
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = 120;
    const midY = height / 2;

    // Clear Canvas
    ctx.clearRect(0, 0, width, height);

    // 1. Draw Background Grid & Zones
    // White advantage zone (top half) - very soft green gradient
    const whiteGrad = ctx.createLinearGradient(0, 0, 0, midY);
    whiteGrad.addColorStop(0, 'rgba(34, 197, 94, 0.05)');
    whiteGrad.addColorStop(1, 'rgba(34, 197, 94, 0)');
    ctx.fillStyle = whiteGrad;
    ctx.fillRect(0, 0, width, midY);

    // Black advantage zone (bottom half) - very soft red/slate gradient
    const blackGrad = ctx.createLinearGradient(0, midY, 0, height);
    blackGrad.addColorStop(0, 'rgba(239, 68, 68, 0)');
    blackGrad.addColorStop(1, 'rgba(239, 68, 68, 0.04)');
    ctx.fillStyle = blackGrad;
    ctx.fillRect(0, midY, width, midY);

    // Midline (equality 0.0)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(width, midY);
    ctx.stroke();
    ctx.setLineDash([]);

    // If there is no history, show a straight line starting at center
    if (history.length === 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Evaluation Chart (0.0)', width / 2, midY - 6);
      return;
    }

    // 2. Map history scores to points
    // We parse score. If it's a mate string 'M4', give it +8. If '-M2', give it -8.
    const getNumericScore = (move) => {
      const score = move.score;
      if (score === undefined || score === null) return 0;
      if (typeof score === 'string') {
        const upper = score.toUpperCase();
        if (upper.startsWith('M')) return 8;
        if (upper.startsWith('-M')) return -8;
        const parsed = parseFloat(score);
        return isNaN(parsed) ? 0 : parsed;
      }
      return score;
    };

    // Keep points: 0.0 at move 0, then the scores
    const scores = [0, ...history.map(getNumericScore)];
    const totalPoints = scores.length;
    
    // Scale scores so that +8 is top, -8 is bottom
    const maxVal = 8.0;
    const getPointY = (val) => {
      // Clamp value
      const clamped = Math.max(-maxVal, Math.min(maxVal, val));
      // Map [-maxVal, maxVal] to [height - 12, 12] so lines don't hit the border edges
      return midY - (clamped / maxVal) * (midY - 12);
    };

    const points = scores.map((scoreVal, index) => {
      // Space evenly across canvas
      const x = totalPoints > 1 ? (index / (totalPoints - 1)) * (width - 24) + 12 : width / 2;
      const y = getPointY(scoreVal);
      return { x, y };
    });

    // 3. Draw curve line
    ctx.strokeStyle = 'url(#lineGrad)';
    // Create a horizontal gradient for the line (purple to cyan)
    const lineGrad = ctx.createLinearGradient(0, 0, width, 0);
    lineGrad.addColorStop(0, '#a855f7');
    lineGrad.addColorStop(1, '#06b6d4');
    
    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      // Draw bezier curves for smoothness
      const xc = (points[i - 1].x + points[i].x) / 2;
      const yc = (points[i - 1].y + points[i].y) / 2;
      ctx.quadraticCurveTo(points[i - 1].x, points[i - 1].y, xc, yc);
    }
    // Finish curve to last point
    if (points.length > 1) {
      const last = points[points.length - 1];
      ctx.lineTo(last.x, last.y);
    }
    ctx.stroke();

    // 4. Highlight Active Move Index
    // activeMoveIndex starts from 0 for move 1 in history, which maps to index activeMoveIndex + 1 in our points list
    const activeIdx = activeMoveIndex !== null ? activeMoveIndex + 1 : points.length - 1;
    const activePoint = points[activeIdx];

    if (activePoint) {
      // Outer glow ring
      ctx.fillStyle = 'rgba(6, 182, 212, 0.4)';
      ctx.beginPath();
      ctx.arc(activePoint.x, activePoint.y, 7, 0, 2 * Math.PI);
      ctx.fill();

      // Inner white core dot
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(activePoint.x, activePoint.y, 3.5, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();

      // Draw mini label above point showing score
      const activeScore = scores[activeIdx];
      const scoreStr = activeScore >= 0 ? `+${activeScore.toFixed(1)}` : activeScore.toFixed(1);
      
      ctx.fillStyle = '#f3f4f6';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      
      // Draw label background box
      const textWidth = ctx.measureText(scoreStr).width + 6;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.lineWidth = 1;
      
      const labelY = activePoint.y - 12;
      // Prevent label going off top canvas
      const adjustedY = labelY < 12 ? activePoint.y + 16 : labelY;
      
      ctx.fillRect(activePoint.x - textWidth / 2, adjustedY - 9, textWidth, 12);
      ctx.strokeRect(activePoint.x - textWidth / 2, adjustedY - 9, textWidth, 12);
      
      ctx.fillStyle = '#06b6d4';
      ctx.fillText(scoreStr, activePoint.x, adjustedY);
    }

  }, [history, activeMoveIndex]);

  return (
    <div className="eval-chart-card">
      <div className="chart-title">
        <span>📈 Game Advantage Progression</span>
      </div>
      <div className="chart-canvas-wrapper">
        <canvas ref={canvasRef} className="chart-canvas" />
      </div>
    </div>
  );
}
