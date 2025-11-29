// server.js
import "dotenv/config";
import express from "express";
import { GoogleGenerativeAI } from "@google/generative-ai";
import ytdl from "@distube/ytdl-core";
import { PassThrough } from "stream";

// Initialize Express app
const app = express();
const port = 3000;

// Middleware to parse JSON bodies
app.use(express.json());

// Serve the static front-end file (index.html)
app.use(express.static("."));

// The client gets the API key from the environment variable GEMINI_API_KEY
// DO NOT hardcode your API key here.
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Function to convert a stream to a base64 string
async function streamToBase64(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.on("data", (chunk) => chunks.push(chunk));
    stream.on("end", () => resolve(Buffer.concat(chunks).toString("base64")));
    stream.on("error", reject);
  });
}

// API route to handle the prompt with a YouTube video
app.post("/generate", async (req, res) => {
  const { prompt, youtubeUrl } = req.body;

  if (!prompt) {
    return res.status(400).json({ error: "Prompt is required." });
  }

  if (!youtubeUrl) {
    return res.status(400).json({ error: "YouTube URL is required." });
  }

  try {
    console.log(
      `Received prompt: "${prompt}" for YouTube URL: "${youtubeUrl}"`
    );

    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    // The Gemini API currently doesn't directly accept YouTube URLs in the Node.js SDK.
    // As a workaround, we will download the video, convert it to a base64 string,
    // and send it to the model.
    if (!ytdl.validateURL(youtubeUrl)) {
      return res.status(400).json({ error: "Invalid YouTube URL." });
    }

    const videoInfo = await ytdl.getInfo(youtubeUrl);
    const format = ytdl.chooseFormat(videoInfo.formats, { quality: "lowest" });

    if (!format) {
      return res
        .status(500)
        .json({ error: "Could not find a suitable video format to process." });
    }

    const videoStream = ytdl(youtubeUrl, { format });
    const videoBase64 = await streamToBase64(videoStream);

    const videoPart = {
      inlineData: {
        data: videoBase64,
        mimeType: "video/mp4",
      },
    };

    const result = await model.generateContent([prompt, videoPart]);
    const response = await result.response;
    const text = response.text();

    res.json({ result: text });
  } catch (error) {
    console.error("Gemini API Error:", error);
    res.status(500).json({ error: "Failed to generate content from AI." });
  }
});

// Start the server
app.listen(port, () => {
  console.log(`Server listening at http://localhost:${port}`);
  console.log("Open your browser and navigate to http://localhost:3000");
});
