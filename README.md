# Deepfake Detector

An AI-powered deepfake detection tool that analyzes images and videos for signs of AI-generated or manipulated content. Uses Google Gemini 2.5 Flash for multi-modal analysis with a simple drag-and-drop web interface.

## How It Works

**Images** — Uploaded images are sent directly to Gemini for single-pass deepfake analysis, returning a confidence score (0–100) and detailed breakdown.

**Videos** — Videos are processed frame-by-frame:
1. ffmpeg extracts frames at 2 FPS
2. Each frame is analyzed independently by Gemini
3. Per-frame confidence scores are averaged into a final result
4. Individual frame analyses are included in the response

## Features

- **Image Analysis** — Instant deepfake detection for uploaded images
- **Video Analysis** — Frame-by-frame video analysis with averaged confidence scoring
- **Confidence Scoring** — 0–100 scale with detailed reasoning for each assessment
- **Simple UI** — Drag-and-drop file upload with real-time results dashboard
- **Multi-format Support** — Accepts common image and video formats via multer

## Tech Stack

- **Backend:** Node.js / Express 5
- **AI Model:** Google Gemini 2.5 Flash (`@google/genai`)
- **Video Processing:** ffmpeg via fluent-ffmpeg (frame extraction at 2 FPS)
- **File Handling:** Multer (multipart uploads)
- **Frontend:** Vanilla HTML/CSS/JS dashboard

## Getting Started

### Prerequisites
- Node.js 18+
- ffmpeg installed and available in PATH
- Google AI Studio API key

### Installation

```bash
npm install
```

### Configuration

Create a `.env` file:

```
GEMINI_API_KEY=your_api_key_here
```

Get your API key at [Google AI Studio](https://aistudio.google.com/api-keys).

### Run

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000).

## API

### `POST /analyze`

Upload an image or video file for deepfake analysis.

**Request:** `multipart/form-data` with a `file` field

**Response:**
```json
{
  "type": "image",
  "confidence": 85,
  "analysis": "Detailed analysis of detected artifacts..."
}
```

For videos, the response includes per-frame breakdowns:
```json
{
  "type": "video",
  "confidence": 72,
  "framesAnalyzed": 48,
  "analysis": "Overall assessment...",
  "frameAnalyses": [...]
}
```

## License

MIT
