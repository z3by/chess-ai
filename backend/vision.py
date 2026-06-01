import cv2
import numpy as np
import logging
import chess

logger = logging.getLogger(__name__)

class ChessBoardVision:
    def __init__(self):
        pass

    def parse_board_image(self, image_path: str) -> dict:
        """
        Parses a digital chessboard screenshot.
        Detects the board grid, identifies pieces in each square, and returns a FEN.
        """
        img = cv2.imread(image_path)
        if img is None:
            raise ValueError(f"Could not load image from path: {image_path}")
            
        h_img, w_img = img.shape[:2]
        logger.info(f"Loaded image of size {w_img}x{h_img}")
        
        # 1. Locate Board Grid
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        
        # Threshold to find square contours
        _, thresh = cv2.threshold(gray, 10, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        
        board_box = None
        max_area = 0
        for cnt in contours:
            x, y, w, h = cv2.boundingRect(cnt)
            aspect_ratio = float(w) / h
            area = w * h
            
            # Chessboards are square (aspect ratio ~1.0) and relatively large
            if 0.95 <= aspect_ratio <= 1.05 and area > (0.05 * h_img * w_img):
                if area > max_area:
                    max_area = area
                    board_box = (x, y, w, h)
                    
        if board_box:
            x, y, w, h = board_box
            logger.info(f"Detected chessboard at x={x}, y={y}, w={w}, h={h}")
            board_img = img[y:y+h, x:x+w]
        else:
            logger.warning("Chessboard contour not detected. Falling back to treating center square of image as board.")
            side = min(h_img, w_img)
            start_x = (w_img - side) // 2
            start_y = (h_img - side) // 2
            board_img = img[start_y:start_y+side, start_x:start_x+side]
            x, y, w, h = start_x, start_y, side, side
            
        # 2. Segment into 8x8 Grid
        cell_h = board_img.shape[0] / 8.0
        cell_w = board_img.shape[1] / 8.0
        
        # Sample cell centers to estimate empty square colors
        cell_centers = []
        for row in range(8):
            row_centers = []
            for col in range(8):
                c_x1 = int(col * cell_w + 0.3 * cell_w)
                c_x2 = int(col * cell_w + 0.7 * cell_w)
                c_y1 = int(row * cell_h + 0.3 * cell_h)
                c_y2 = int(row * cell_h + 0.7 * cell_h)
                
                cell_roi = board_img[c_y1:c_y2, c_x1:c_x2]
                avg_color = cv2.mean(cell_roi)[:3] # BGR
                row_centers.append(avg_color)
            cell_centers.append(row_centers)
            
        # Light and dark squares checkerboard grouping
        group_0 = []
        group_1 = []
        for row in range(8):
            for col in range(8):
                color = cell_centers[row][col]
                if (row + col) % 2 == 0:
                    group_0.append(color)
                else:
                    group_1.append(color)
                    
        median_0 = np.median(group_0, axis=0)
        median_1 = np.median(group_1, axis=0)
        
        # Determine empty light vs dark colors using average brightness
        brightness_0 = 0.299 * median_0[2] + 0.587 * median_0[1] + 0.114 * median_0[0]
        brightness_1 = 0.299 * median_1[2] + 0.587 * median_1[1] + 0.114 * median_1[0]
        
        if brightness_0 > brightness_1:
            empty_light_color = median_0
            empty_dark_color = median_1
            light_idx = 0
            brightness_light = brightness_0
            brightness_dark = brightness_1
        else:
            empty_light_color = median_1
            empty_dark_color = median_0
            light_idx = 1
            brightness_light = brightness_1
            brightness_dark = brightness_0
            
        # 3. Detect Pieces
        grid_state = []
        
        for row in range(8):
            grid_row = []
            for col in range(8):
                is_light = ((row + col) % 2 == light_idx)
                expected_color = empty_light_color if is_light else empty_dark_color
                
                # Coordinates inside board_img
                c_x1 = int(col * cell_w)
                c_x2 = int((col + 1) * cell_w)
                c_y1 = int(row * cell_h)
                c_y2 = int((row + 1) * cell_h)
                
                cell_img = board_img[c_y1:c_y2, c_x1:c_x2]
                
                # Check piece presence using center margin to avoid boundary lines
                margin_w = int(cell_w * 0.15)
                margin_h = int(cell_h * 0.15)
                inner_cell = cell_img[margin_h:-margin_h, margin_w:-margin_w]
                
                diff = np.sqrt(np.sum((inner_cell.astype(float) - expected_color) ** 2, axis=2))
                
                threshold_val = 25.0
                deviating_pixels = np.sum(diff > threshold_val)
                total_pixels = inner_cell.shape[0] * inner_cell.shape[1]
                deviation_ratio = deviating_pixels / total_pixels
                
                if deviation_ratio > 0.15: # Piece detected!
                    mask = diff > threshold_val
                    piece_pixels = inner_cell[mask]
                    
                    # Brightness heuristic for color (White or Black)
                    brightness = 0.299 * piece_pixels[:, 2] + 0.587 * piece_pixels[:, 1] + 0.114 * piece_pixels[:, 0]
                    avg_brightness = np.mean(brightness)
                    
                    # If average brightness is closer to white empty square brightness, it's White
                    # Or check absolute threshold
                    mid_brightness = (brightness_light + brightness_dark) / 2.0
                    is_white_piece = avg_brightness > mid_brightness or avg_brightness > 130
                    
                    # Classification using contour geometry
                    mask_uint8 = (mask * 255).astype(np.uint8)
                    contours_piece, _ = cv2.findContours(mask_uint8, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
                    
                    piece_char = 'P' # Default
                    if contours_piece:
                        c_x, c_y, c_w, c_h = cv2.boundingRect(np.vstack(contours_piece))
                        rel_height = c_h / inner_cell.shape[0]
                        rel_width = c_w / inner_cell.shape[1]
                        
                        if rel_height > 0.82:
                            # King or Queen
                            if rel_width > 0.6:
                                piece_char = 'K'
                            else:
                                piece_char = 'Q'
                        elif rel_height > 0.68:
                            # Rook, Bishop, Knight
                            left_half = mask_uint8[:, :mask_uint8.shape[1]//2]
                            right_half = mask_uint8[:, mask_uint8.shape[1]//2:]
                            left_sum = np.sum(left_half > 0)
                            right_sum = np.sum(right_half > 0)
                            ratio = max(left_sum, right_sum) / (min(left_sum, right_sum) + 1)
                            
                            if ratio > 1.35:
                                piece_char = 'N'
                            elif rel_width > 0.58:
                                piece_char = 'R'
                            else:
                                piece_char = 'B'
                        else:
                            piece_char = 'P'
                            
                    if not is_white_piece:
                        piece_char = piece_char.lower()
                        
                    grid_row.append(piece_char)
                else:
                    grid_row.append(None)
            grid_state.append(grid_row)
            
        # 4. Construct FEN
        fen_rows = []
        for row in range(8):
            empty_count = 0
            row_str = ""
            for col in range(8):
                piece = grid_state[row][col]
                if piece is None:
                    empty_count += 1
                else:
                    if empty_count > 0:
                        row_str += str(empty_count)
                        empty_count = 0
                    row_str += piece
            if empty_count > 0:
                row_str += str(empty_count)
            fen_rows.append(row_str)
            
        fen_placement = "/".join(fen_rows)
        
        # Decide starting player color: usually white
        fen = f"{fen_placement} w KQkq - 0 1"
        
        # Validate FEN
        try:
            chess.Board(fen)
            confidence = 0.95
        except Exception:
            logger.error(f"Generated invalid FEN from vision: {fen}. Falling back to default.")
            fen = chess.STARTING_FEN
            confidence = 0.50
            
        return {
            "fen": fen,
            "confidence": confidence
        }
