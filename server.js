// server.js
import "dotenv/config";
import express from "express";
import { GoogleGenAI } from "@google/genai";
import multer from "multer";
import ffmpeg from "fluent-ffmpeg";
import fs from "fs";
import path from "path";

// Initialize Express app
const app = express();
const port = 3000;

// Middleware to parse JSON bodies
app.use(express.json());

// Serve the static front-end file (index.html)
app.use(express.static("."));

// Gemini client using env key
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

// Multer for file uploads (keeps files in memory)
const upload = multer({ storage: multer.memoryStorage() });

/* -------- IMAGE + VIDEO DEEPFAKE ENDPOINT -------- */
app.post("/analyze-media", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded." });
    }

    const isVideo = req.file.mimetype === "video/mp4";

    // ---------------------------------------------------------------
    // IMAGE HANDLING
    // ---------------------------------------------------------------
    if (!isVideo) {
      const base64Image = req.file.buffer.toString("base64");

      const prompt = `
You are a deepfake forensics expert.

Analyze this image for signs of AI manipulation, including:
- unnatural facial warping
- irregular eye reflections or mismatched catchlights
- inconsistent shadows or lighting direction
- distorted teeth, ears, or hands
- texture artifacts around the hairline or jawline
- blurred or melted backgrounds
- abnormal skin smoothing or plastic-like texture
- mismatched depth of field
- patch-like artifacts from face swapping

Return ONLY valid JSON, with no markdown fences:

{
  "confidence": "0-100",
  "analysis": "text"
}
`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [
          { text: prompt },
          {
            inlineData: {
              mimeType: req.file.mimetype,
              data: base64Image,
            },
          },
        ],
      });

      const rawText =
        typeof response.text === "function" ? response.text() : response.text;

      console.log("\n\n--- RAW GEMINI IMAGE OUTPUT ---\n", rawText);

      // Remove markdown code fences if present
      let cleaned = rawText.trim();
      const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
      if (fenced) cleaned = fenced[1].trim();

      let parsed;
      try {
        parsed = JSON.parse(cleaned);
      } catch (err) {
        console.warn("Image JSON parse failed:", err);
        parsed = {
          confidence: "N/A",
          analysis: rawText,
        };
      }

      return res.json(parsed);
    }

    // ---------------------------------------------------------------
    // VIDEO HANDLING
    // ---------------------------------------------------------------

    console.log("Processing uploaded video...");

    const videoPath = "temp_video.mp4";
    fs.writeFileSync(videoPath, req.file.buffer);

    const frameDir = "frames";
    if (!fs.existsSync(frameDir)) fs.mkdirSync(frameDir);

    // Extract video frames at ~2 FPS
    await new Promise((resolve, reject) => {
      ffmpeg(videoPath)
        .output(`${frameDir}/frame_%04d.jpg`)
        .outputOptions(["-vf fps=2"])
        .on("end", resolve)
        .on("error", reject)
        .run();
    });

    const frames = fs.readdirSync(frameDir).filter((f) => f.endsWith(".jpg"));

    console.log(`Extracted ${frames.length} frames.`);

    let total = 0;
    let count = 0;

    const framePrompt = `
You are a deepfake forensics expert.
Analyze this single video frame for signs of AI manipulation, including:
- unnatural facial warping
- irregular eye reflections or mismatched catchlights
- inconsistent shadows or lighting direction
- distorted teeth, ears, or hands
- texture artifacts around the hairline or jawline
- blurred or melted backgrounds
- abnormal skin smoothing or plastic-like texture
- mismatched depth of field
- patch-like artifacts from face swapping

Return ONLY valid JSON, with no markdown fences:

{
  "confidence": "0-100",
  "analysis": "text"
}
`;

    for (const frame of frames) {
      const framePath = `${frameDir}/${frame}`;
      const base64Frame = fs.readFileSync(framePath).toString("base64");

      const result = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [
          { text: framePrompt },
          {
            inlineData: {
              mimeType: "image/jpeg",
              data: base64Frame,
            },
          },
        ],
      });

      const raw =
        typeof result.text === "function" ? result.text() : result.text;

      // Clean possible markdown fences
      let cleaned = raw.trim();
      const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
      if (fenced) cleaned = fenced[1].trim();

      try {
        const json = JSON.parse(cleaned);
        const conf = parseFloat(json.confidence);

        if (!isNaN(conf)) {
          total += conf;
          count++;
        }
      } catch (err) {
        console.warn("Frame JSON parse failed:", err);
      }
    }

    const avg = count > 0 ? (total / count).toFixed(2) : "0";

    // Cleanup temporary files
    fs.unlinkSync(videoPath);
    frames.forEach((f) => fs.unlinkSync(`${frameDir}/${f}`));

    return res.json({
      confidence: avg,
      analysis: "Video processed frame-by-frame with Gemini Flash.",
      frameCount: count,
    });
  } catch (err) {
    console.error("Deepfake analysis error (video):", err);
    res.status(500).json({ error: "Media analysis failed." });
  }
});

// Start the server
app.listen(port, () => {
  console.log(`Server listening at http://localhost:${port}`);
  console.log("Open your browser and navigate to http://localhost:3000");
});
