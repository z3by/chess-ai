FROM python:3.12-slim

# Install system dependencies
# - stockfish: Chess analysis engine
# - libgl1, libglib2.0-0: OpenGL and GLib libraries required by OpenCV (cv2)
RUN apt-get update && apt-get install -y --no-install-recommends \
    stockfish \
    libgl1 \
    libglib2.0-0 \
    && ln -s /usr/games/stockfish /usr/local/bin/stockfish \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy requirements and install
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy source code
COPY . .

EXPOSE 8000

# Start FastAPI server
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
