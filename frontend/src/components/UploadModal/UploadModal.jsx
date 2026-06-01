import React, { useState, useEffect } from 'react';
import './UploadModal.css';

const UNICODE_PIECES = {
  'K': { char: '♔', name: 'White King' },
  'Q': { char: '♕', name: 'White Queen' },
  'R': { char: '♖', name: 'White Rook' },
  'B': { char: '♗', name: 'White Bishop' },
  'N': { char: '♘', name: 'White Knight' },
  'P': { char: '♙', name: 'White Pawn' },
  'k': { char: '♚', name: 'Black King' },
  'q': { char: '♛', name: 'Black Queen' },
  'r': { char: '♜', name: 'Black Rook' },
  'b': { char: '♝', name: 'Black Bishop' },
  'n': { char: '♞', name: 'Black Knight' },
  'p': { char: '♟', name: 'Black Pawn' }
};

// Helper: Parse FEN piece string to 8x8 grid
const parseFenToGrid = (fen) => {
  if (!fen) return Array(8).fill(null).map(() => Array(8).fill(null));
  
  const piecePart = fen.trim().split(' ')[0];
  const rows = piecePart.split('/');
  const grid = [];
  
  for (let r = 0; r < 8; r++) {
    const row = [];
    const fenRow = rows[r] || '8';
    
    for (let c = 0; c < fenRow.length; c++) {
      const char = fenRow[c];
      if (isNaN(char)) {
        row.push(char);
      } else {
        const emptyCount = parseInt(char);
        for (let e = 0; e < emptyCount; e++) {
          row.push(null);
        }
      }
    }
    // Fill to 8 just in case
    while (row.length < 8) row.push(null);
    grid.push(row);
  }
  return grid;
};

// Helper: Convert 8x8 grid to FEN piece string
const serializeGridToFen = (grid) => {
  const rows = [];
  for (let r = 0; r < 8; r++) {
    let fenRow = '';
    let emptyCount = 0;
    for (let c = 0; c < 8; c++) {
      const val = grid[r][c];
      if (val === null) {
        emptyCount++;
      } else {
        if (emptyCount > 0) {
          fenRow += emptyCount;
          emptyCount = 0;
        }
        fenRow += val;
      }
    }
    if (emptyCount > 0) {
      fenRow += emptyCount;
    }
    rows.push(fenRow);
  }
  return rows.join('/') + ' w KQkq - 0 1';
};

export default function UploadModal({ isOpen, onClose, onLoadBoard }) {
  const [file, setFile] = useState(null);
  const [isDragActive, setIsDragActive] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // Editor view states
  const [showEditor, setShowEditor] = useState(false);
  const [editorGrid, setEditorGrid] = useState(null);
  const [selectedSquare, setSelectedSquare] = useState(null); // { r, c }
  const [confidence, setConfidence] = useState(null);

  // Reset states on open/close
  useEffect(() => {
    if (isOpen) {
      setFile(null);
      setError(null);
      setIsLoading(false);
      setShowEditor(false);
      setEditorGrid(null);
      setSelectedSquare(null);
      setConfidence(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Handle Drag Events
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragActive(true);
    } else if (e.type === 'dragleave') {
      setIsDragActive(false);
    }
  };

  // Handle Drop Event
  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      if (droppedFile.type.startsWith('image/')) {
        setFile(droppedFile);
        setError(null);
      } else {
        setError('Please drop an image file (PNG, JPG, JPEG).');
      }
    }
  };

  // Handle Input File Selection
  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setError(null);
    }
  };

  // Upload and Parse Image
  const handleUploadSubmit = async () => {
    if (!file) return;

    setIsLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/api/vision/import', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        throw new Error(`Server returned error status: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.fen) {
        setEditorGrid(parseFenToGrid(data.fen));
        setConfidence(data.confidence || 0.9);
        setShowEditor(true);
      } else {
        throw new Error(data.error || 'Failed to detect board state.');
      }
    } catch (err) {
      setError(err.message || 'An error occurred during CV import.');
    } finally {
      setIsLoading(false);
    }
  };

  // Select square in the grid editor
  const handleSquareSelect = (r, c) => {
    setSelectedSquare({ r, c });
  };

  // Apply piece to selected square
  const handleApplyPiece = (pieceCode) => {
    if (!selectedSquare || !editorGrid) return;
    const { r, c } = selectedSquare;
    
    const newGrid = editorGrid.map((rowArr, rowIndex) => 
      rowArr.map((cell, colIndex) => {
        if (rowIndex === r && colIndex === c) {
          return pieceCode; // can be null or a piece char
        }
        return cell;
      })
    );

    setEditorGrid(newGrid);
  };

  // Complete and load onto board
  const handleCompleteImport = () => {
    if (!editorGrid) return;
    const finalFen = serializeGridToFen(editorGrid);
    onLoadBoard(finalFen);
    onClose();
  };

  const getSquareName = (r, c) => {
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'];
    return files[c] + ranks[r];
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        {/* Modal Header */}
        <div className="modal-header">
          <h2>📷 CV Board Import</h2>
          <button className="close-btn" onClick={onClose}>&times;</button>
        </div>

        {/* Modal Body */}
        <div className="modal-body">
          {!showEditor ? (
            /* STEP 1: Upload Screen */
            <div className="upload-view">
              <p className="upload-intro">
                Upload a screenshot or photo of a chessboard (2D digital boards yield the highest accuracy). 
                The system will automatically detect the position and populate the digital board.
              </p>

              {/* Drag Area */}
              <div 
                className={`drag-area ${isDragActive ? 'drag-active' : ''} ${file ? 'has-file' : ''}`}
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
              >
                {isLoading ? (
                  <div className="upload-loading">
                    <div className="loading-spinner"></div>
                    <p>Processing board image...</p>
                    <p className="subtitle">Detecting 8x8 grid and classifying pieces...</p>
                  </div>
                ) : file ? (
                  <div className="file-preview">
                    <span className="file-icon">🖼️</span>
                    <span className="file-name">{file.name}</span>
                    <button className="remove-file-btn" onClick={() => setFile(null)}>Remove</button>
                  </div>
                ) : (
                  <div className="upload-prompt">
                    <span className="upload-icon">📥</span>
                    <p>Drag and drop board image here, or <span>browse files</span></p>
                    <p className="formats-label">Supports PNG, JPG, JPEG</p>
                    <input 
                      type="file" 
                      className="hidden-file-input" 
                      accept="image/*"
                      onChange={handleFileChange}
                    />
                  </div>
                )}
              </div>

              {error && <div className="upload-error">⚠️ {error}</div>}

              {/* Submit Button */}
              <div className="upload-actions">
                <button 
                  className="modal-btn cancel-btn" 
                  onClick={onClose} 
                  disabled={isLoading}
                >
                  Cancel
                </button>
                <button 
                  className="modal-btn submit-btn" 
                  onClick={handleUploadSubmit}
                  disabled={!file || isLoading}
                >
                  Analyze Image
                </button>
              </div>
            </div>
          ) : (
            /* STEP 2: Editor/Corrector View */
            <div className="editor-view">
              <div className="editor-alert warning">
                💡 <strong>Verify detected layout:</strong> Confidence rating is {Math.round(confidence * 100)}%. Click a square and select pieces from the right palette to fix errors.
              </div>

              <div className="editor-workspace">
                {/* 8x8 Mini Grid */}
                <div className="mini-board-container">
                  <div className="rank-labels">
                    {['8','7','6','5','4','3','2','1'].map(r => <span key={r}>{r}</span>)}
                  </div>
                  <div className="board-grid-wrapper">
                    <div className="mini-board-grid">
                      {editorGrid.map((rowArr, rIdx) => (
                        <div key={rIdx} className="board-grid-row">
                          {rowArr.map((cell, cIdx) => {
                            const isDark = (rIdx + cIdx) % 2 === 1;
                            const isSelected = selectedSquare && selectedSquare.r === rIdx && selectedSquare.c === cIdx;
                            const piece = cell ? UNICODE_PIECES[cell] : null;

                            return (
                              <button
                                key={cIdx}
                                className={`mini-square ${isDark ? 'dark-sq' : 'light-sq'} ${isSelected ? 'selected-sq' : ''}`}
                                onClick={() => handleSquareSelect(rIdx, cIdx)}
                                title={getSquareName(rIdx, cIdx)}
                              >
                                {piece ? (
                                  <span className={`mini-piece ${cell === cell.toLowerCase() ? 'black-piece' : 'white-piece'}`}>
                                    {piece.char}
                                  </span>
                                ) : null}
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                    <div className="file-labels">
                      {['a','b','c','d','e','f','g','h'].map(f => <span key={f}>{f}</span>)}
                    </div>
                  </div>
                </div>

                {/* Editor Sidebar / Control Palette */}
                <div className="editor-palette">
                  {selectedSquare ? (
                    <div className="palette-section">
                      <h5>Edit Square: {getSquareName(selectedSquare.r, selectedSquare.c).toUpperCase()}</h5>
                      
                      <p className="palette-title">White Pieces</p>
                      <div className="pieces-palette-row">
                        {['P', 'N', 'B', 'R', 'Q', 'K'].map((pCode) => (
                          <button 
                            key={pCode} 
                            className="palette-piece-btn"
                            onClick={() => handleApplyPiece(pCode)}
                            title={UNICODE_PIECES[pCode].name}
                          >
                            {UNICODE_PIECES[pCode].char}
                          </button>
                        ))}
                      </div>

                      <p className="palette-title">Black Pieces</p>
                      <div className="pieces-palette-row">
                        {['p', 'n', 'b', 'r', 'q', 'k'].map((pCode) => (
                          <button 
                            key={pCode} 
                            className="palette-piece-btn black-btn-color"
                            onClick={() => handleApplyPiece(pCode)}
                            title={UNICODE_PIECES[pCode].name}
                          >
                            {UNICODE_PIECES[pCode].char}
                          </button>
                        ))}
                      </div>

                      <button 
                        className="palette-action-btn clear-btn"
                        onClick={() => handleApplyPiece(null)}
                      >
                        🧹 Clear Square
                      </button>
                    </div>
                  ) : (
                    <div className="palette-empty-hint">
                      <p>Select any square on the board grid to place or remove pieces.</p>
                    </div>
                  )}

                  <div className="fen-debug-display">
                    <p className="fen-debug-title">Current FEN Output:</p>
                    <textarea 
                      className="fen-textbox" 
                      readOnly 
                      value={serializeGridToFen(editorGrid)} 
                    />
                  </div>
                </div>
              </div>

              {/* Editor Buttons */}
              <div className="editor-actions">
                <button 
                  className="modal-btn cancel-btn" 
                  onClick={() => setShowEditor(false)}
                >
                  ← Back to Upload
                </button>
                <button 
                  className="modal-btn submit-btn" 
                  onClick={handleCompleteImport}
                >
                  🚀 Load Position to Game
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
