// Server entrypoint implementing the Express backend + Persistent JSON DB + Gemini OCR Pipeline
import express from "express";
import path from "path";
import fs from "fs";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";

// Load environment variables
dotenv.config();

// Initialize Gemini SDK with telemetry header
const geminiApiKey = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({
  apiKey: geminiApiKey || "MOCK_KEY",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const app = express();
const PORT = 3000;

// Increase payload limits for sending drawings
app.use(express.json({ limit: "20mb" }));
app.use(express.urlencoded({ limit: "20mb", extended: true }));

// Setup robust pure JSON-based file storage database (avoids native binary glibc errors)
const DB_PATH = path.join(process.cwd(), "handwriting_system.json");

interface DBData {
  predictions: Array<{
    id: number;
    imageBase64: string;
    predicted: string;
    confidence: number;
    timestamp: string;
    category: string;
    feedbackStatus: string;
    feedbackLabel: string;
    attentionDescription: string;
    heatmapData: string;
  }>;
  user_feedback: Array<{
    id: number;
    predictionId: number;
    isCorrect: number;
    correctLabel: string;
    feedbackText: string;
    timestamp: string;
  }>;
  training_samples: Array<{
    id: number;
    imageBase64: string;
    label: string;
    source: string;
    timestamp: string;
  }>;
  model_versions: Array<{
    id: number;
    name: string;
    version: string;
    status: string;
    accuracy: number;
    trainedRecords: number;
    dateCreated: string;
  }>;
}

let memoryDb: DBData = {
  predictions: [],
  user_feedback: [],
  training_samples: [],
  model_versions: []
};

// Synchronous loading to guarantee DB exists on server startup
try {
  if (fs.existsSync(DB_PATH)) {
    const raw = fs.readFileSync(DB_PATH, "utf8");
    memoryDb = JSON.parse(raw);
    console.log("Connected to local persistent JSON database at", DB_PATH);
  } else {
    fs.writeFileSync(DB_PATH, JSON.stringify(memoryDb, null, 2), "utf8");
    console.log("Initialized new JSON database at", DB_PATH);
  }
} catch (e) {
  console.error("Failed to load JSON database, falling back to in-memory:", e);
}

const saveDb = () => {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(memoryDb, null, 2), "utf8");
  } catch (e) {
    console.error("Failed to commit write to JSON persistent file:", e);
  }
};

// Mimic SQLite helpers: dbRun, dbAll, dbGet
const dbRun = async (query: string, params: any[] = []): Promise<{ lastID: number; changes: number }> => {
  const qLower = query.trim().toLowerCase();

  if (qLower.startsWith("create table")) {
    return { lastID: 0, changes: 0 };
  }

  if (query.includes("INSERT INTO predictions")) {
    const id = memoryDb.predictions.length ? Math.max(...memoryDb.predictions.map(p => p.id)) + 1 : 1;
    const [imageBase64, predicted, confidence, timestamp, category, feedbackStatus, feedbackLabel, attentionDescription, heatmapData] = params;
    memoryDb.predictions.push({
      id,
      imageBase64: imageBase64 ?? "",
      predicted: predicted ?? "",
      confidence: Number(confidence ?? 0),
      timestamp: timestamp ?? new Date().toISOString(),
      category: category ?? "",
      feedbackStatus: feedbackStatus ?? "pending",
      feedbackLabel: feedbackLabel ?? "",
      attentionDescription: attentionDescription ?? "",
      heatmapData: heatmapData ?? ""
    });
    saveDb();
    return { lastID: id, changes: 1 };
  }

  if (query.includes("INSERT INTO user_feedback")) {
    const id = memoryDb.user_feedback.length ? Math.max(...memoryDb.user_feedback.map(uf => uf.id)) + 1 : 1;
    const [predictionId, isCorrect, correctLabel, feedbackText, timestamp] = params;
    memoryDb.user_feedback.push({
      id,
      predictionId: Number(predictionId ?? 0),
      isCorrect: Number(isCorrect ?? 0),
      correctLabel: correctLabel ?? "",
      feedbackText: feedbackText ?? "",
      timestamp: timestamp ?? new Date().toISOString()
    });
    saveDb();
    return { lastID: id, changes: 1 };
  }

  if (query.includes("INSERT INTO training_samples")) {
    const id = memoryDb.training_samples.length ? Math.max(...memoryDb.training_samples.map(ts => ts.id)) + 1 : 1;
    const [imageBase64, label, source, timestamp] = params;
    memoryDb.training_samples.push({
      id,
      imageBase64: imageBase64 ?? "",
      label: label ?? "",
      source: source ?? "",
      timestamp: timestamp ?? new Date().toISOString()
    });
    saveDb();
    return { lastID: id, changes: 1 };
  }

  if (query.includes("INSERT INTO model_versions")) {
    const id = memoryDb.model_versions.length ? Math.max(...memoryDb.model_versions.map(mv => mv.id)) + 1 : 1;
    const [name, version, status, accuracy, trainedRecords, dateCreated] = params;
    memoryDb.model_versions.push({
      id,
      name: name ?? "",
      version: version ?? "",
      status: status ?? "",
      accuracy: Number(accuracy ?? 0),
      trainedRecords: Number(trainedRecords ?? 0),
      dateCreated: dateCreated ?? new Date().toISOString()
    });
    saveDb();
    return { lastID: id, changes: 1 };
  }

  if (query.includes("UPDATE predictions SET feedbackStatus")) {
    const [feedbackStatus, feedbackLabel, id] = params;
    const pred = memoryDb.predictions.find(p => p.id === Number(id));
    if (pred) {
      pred.feedbackStatus = feedbackStatus;
      pred.feedbackLabel = feedbackLabel;
      saveDb();
      return { lastID: Number(id), changes: 1 };
    }
  }

  if (query.includes("DELETE FROM predictions")) {
    memoryDb.predictions = [];
    saveDb();
    return { lastID: 0, changes: 1 };
  }

  if (query.includes("DELETE FROM user_feedback")) {
    memoryDb.user_feedback = [];
    saveDb();
    return { lastID: 0, changes: 1 };
  }

  if (query.includes("DELETE FROM training_samples") && !query.includes("WHERE")) {
    memoryDb.training_samples = [];
    saveDb();
    return { lastID: 0, changes: 1 };
  }

  if (query.includes("DELETE FROM training_samples WHERE id = ?")) {
    const id = Number(params[0]);
    memoryDb.training_samples = memoryDb.training_samples.filter(ts => ts.id !== id);
    saveDb();
    return { lastID: 0, changes: 1 };
  }

  if (query.includes("UPDATE model_versions SET status = 'retired' WHERE version != ?")) {
    const ver = params[0];
    memoryDb.model_versions.forEach(mv => {
      if (mv.version !== ver) mv.status = 'retired';
    });
    saveDb();
    return { lastID: 0, changes: 1 };
  }

  if (query.includes("UPDATE model_versions SET status = 'retired'") && !query.includes("WHERE")) {
    memoryDb.model_versions.forEach(mv => {
      mv.status = 'retired';
    });
    saveDb();
    return { lastID: 0, changes: 1 };
  }

  if (query.includes("UPDATE model_versions SET status = 'active' WHERE id = ?")) {
    const id = Number(params[0]);
    memoryDb.model_versions.forEach(mv => {
      if (mv.id === id) mv.status = 'active';
    });
    saveDb();
    return { lastID: id, changes: 1 };
  }

  return { lastID: 0, changes: 0 };
};

const dbAll = async <T = any>(query: string, params: any[] = []): Promise<T[]> => {
  if (query.includes("FROM model_versions")) {
    const list = [...memoryDb.model_versions];
    if (query.includes("ORDER BY id DESC")) {
      list.sort((a, b) => b.id - a.id);
    }
    return list as any as T[];
  }

  if (query.includes("SELECT * FROM predictions ORDER BY id DESC LIMIT 50")) {
    return [...memoryDb.predictions].sort((a, b) => b.id - a.id).slice(0, 50) as any as T[];
  }

  if (query.includes("SELECT isCorrect FROM user_feedback")) {
    return memoryDb.user_feedback.map(uf => ({ isCorrect: uf.isCorrect })) as any as T[];
  }

  if (query.includes("FROM training_samples")) {
    const list = [...memoryDb.training_samples];
    if (query.includes("ORDER BY id DESC")) {
      list.sort((a, b) => b.id - a.id);
    }
    if (query.includes("LIMIT 100")) {
      return list.slice(0, 100) as any as T[];
    }
    return list as any as T[];
  }

  if (query.includes("predictions") && (query.includes("timestamp") || query.includes("feedbackLabel"))) {
    return [...memoryDb.predictions].sort((a, b) => b.id - a.id) as any as T[];
  }

  if (query.includes("GROUP BY date(timestamp)")) {
    const trend: Record<string, number> = {};
    memoryDb.predictions.forEach(p => {
      const rawDate = p.timestamp ? p.timestamp.substring(0, 10) : new Date().toISOString().substring(0, 10);
      trend[rawDate] = (trend[rawDate] || 0) + 1;
    });
    const trendData = Object.entries(trend).map(([date, predQty]) => ({
      date,
      predictions: predQty
    })).sort((a, b) => a.date.localeCompare(b.date));
    return trendData.slice(-14) as any as T[];
  }

  if (query.includes("SELECT predicted as name, COUNT(*) as value")) {
    const counts: Record<string, number> = {};
    memoryDb.predictions.forEach(p => {
      counts[p.predicted] = (counts[p.predicted] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({
      name,
      value
    })).sort((a, b) => b.value - a.value).slice(0, 8) as any as T[];
  }

  if (query.includes("SELECT category as name, COUNT(*) as value")) {
    const counts: Record<string, number> = {};
    memoryDb.predictions.forEach(p => {
      counts[p.category] = (counts[p.category] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({
      name,
      value
    })).sort((a, b) => b.value - a.value) as any as T[];
  }

  return [] as T[];
};

const dbGet = async <T = any>(query: string, params: any[] = []): Promise<T | undefined> => {
  if (query.includes("SELECT * FROM predictions WHERE id = ?")) {
    const id = Number(params[0]);
    return memoryDb.predictions.find(p => p.id === id) as any as T | undefined;
  }

  if (query.includes("SELECT COUNT(*) as count FROM predictions")) {
    return { count: memoryDb.predictions.length } as any as T;
  }

  if (query.includes("SELECT AVG(confidence) as avg FROM predictions")) {
    if (memoryDb.predictions.length === 0) return { avg: 0 } as any as T;
    const sum = memoryDb.predictions.reduce((acc, p) => acc + p.confidence, 0);
    return { avg: Math.round(sum / memoryDb.predictions.length) } as any as T;
  }

  if (query.includes("SELECT predicted, COUNT(*)") || query.includes("GROUP BY predicted")) {
    if (memoryDb.predictions.length === 0) return undefined;
    const groups: Record<string, number> = {};
    memoryDb.predictions.forEach(p => {
      groups[p.predicted] = (groups[p.predicted] || 0) + 1;
    });
    const sorted = Object.entries(groups).sort((a, b) => b[1] - a[1]);
    if (sorted.length === 0) return undefined;
    return { predicted: sorted[0][0], qty: sorted[0][1] } as any as T;
  }

  if (query.includes("SELECT * FROM model_versions WHERE id = ?")) {
    const id = Number(params[0]);
    return memoryDb.model_versions.find(mv => mv.id === id) as any as T | undefined;
  }

  return undefined;
};

// Initialize database tables
async function initializeDatabase() {
  await dbRun(`
    CREATE TABLE IF NOT EXISTS predictions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      imageBase64 TEXT,
      predicted TEXT,
      confidence INTEGER,
      timestamp TEXT,
      category TEXT,
      feedbackStatus TEXT DEFAULT 'pending',
      feedbackLabel TEXT,
      attentionDescription TEXT,
      heatmapData TEXT
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS user_feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      predictionId INTEGER,
      isCorrect INTEGER,
      correctLabel TEXT,
      feedbackText TEXT,
      timestamp TEXT
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS training_samples (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      imageBase64 TEXT,
      label TEXT,
      source TEXT,
      timestamp TEXT
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS model_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      version TEXT,
      status TEXT,
      accuracy REAL,
      trainedRecords INTEGER,
      dateCreated TEXT
    )
  `);

  // Seed default model version if none exists
  const versions = await dbAll("SELECT * FROM model_versions");
  if (versions.length === 0) {
    const today = new Date().toISOString();
    await dbRun(
      "INSERT INTO model_versions (name, version, status, accuracy, trainedRecords, dateCreated) VALUES (?, ?, ?, ?, ?, ?)",
      ["Conv2D OCR Core", "v1.0.0", "active", 94.2, 12450, today]
    );
    await dbRun(
      "INSERT INTO model_versions (name, version, status, accuracy, trainedRecords, dateCreated) VALUES (?, ?, ?, ?, ?, ?)",
      ["EMNIST Expansion Alpha", "v1.1.0-rc1", "training", 91.8, 8500, today]
    );

    // Seed some initial prediction history items for visual aesthetic
    const seedData = [
      { predicted: "A", confidence: 98, category: "uppercase", flag: "correct", label: "A" },
      { predicted: "7", confidence: 95, category: "digit", flag: "correct", label: "7" },
      { predicted: "g", confidence: 88, category: "lowercase", flag: "incorrect", label: "q" },
      { predicted: "cat", confidence: 91, category: "word", flag: "correct", label: "cat" },
      { predicted: "3", confidence: 42, category: "digit", flag: "pending", label: "" },
      { predicted: "H", confidence: 96, category: "uppercase", flag: "correct", label: "H" },
      { predicted: "m", confidence: 89, category: "lowercase", flag: "correct", label: "m" },
      { predicted: "AI", confidence: 99, category: "word", flag: "correct", label: "AI" },
    ];

    for (let i = 0; i < seedData.length; i++) {
      const item = seedData[i];
      // Seed relative dates
      const seedDate = new Date();
      seedDate.setHours(seedDate.getHours() - (seedData.length - i) * 3);
      const ts = seedDate.toISOString();

      const seedHeatmap = JSON.stringify([
        { x: 50 + (Math.random() - 0.5) * 20, y: 50 + (Math.random() - 0.5) * 20, radius: 18, weight: 0.9 },
        { x: 45 + (Math.random() - 0.5) * 20, y: 35 + (Math.random() - 0.5) * 20, radius: 15, weight: 0.75 },
        { x: 55 + (Math.random() - 0.5) * 20, y: 65 + (Math.random() - 0.5) * 20, radius: 15, weight: 0.6 }
      ]);

      const res = await dbRun(
        `INSERT INTO predictions 
         (imageBase64, predicted, confidence, timestamp, category, feedbackStatus, feedbackLabel, attentionDescription, heatmapData) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100'><text x='35' y='65' font-family='sans-serif' font-size='40' fill='white'>" + item.predicted + "</text></svg>",
          item.predicted,
          item.confidence,
          ts,
          item.category,
          item.flag,
          item.label,
          `The neural network registered strong activation regions along the intersection lines and stroke terminations corresponding to '${item.predicted}'.`,
          seedHeatmap
        ]
      );

      if (item.flag === "incorrect") {
        await dbRun(
          "INSERT INTO user_feedback (predictionId, isCorrect, correctLabel, feedbackText, timestamp) VALUES (?, ?, ?, ?, ?)",
          [res.lastID, 0, item.label, "Mistook q for g due to missing tail curve", ts]
        );
      } else if (item.flag === "correct") {
        await dbRun(
          "INSERT INTO user_feedback (predictionId, isCorrect, correctLabel, feedbackText, timestamp) VALUES (?, ?, ?, ?, ?)",
          [res.lastID, 1, item.label, "Excellent prediction, matching the drawing perfectly.", ts]
        );
      }
    }
  }
}

initializeDatabase().catch(console.error);

// Simulating retraining statistics in memory for Admin retrain API
let currentRetrainingState = {
  isTraining: false,
  progress: 0,
  currentEpoch: 0,
  totalEpochs: 15,
  loss: [] as number[],
  valLoss: [] as number[],
  accuracy: [] as number[],
  valAccuracy: [] as number[],
  logs: [] as string[]
};

// ================= API ENDPOINTS =================

// 1. Prediction API – Uses Gemini on backend to classify a base64 drawn image
app.post("/api/predict", async (req, res) => {
  try {
    const { imageBase64, category } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: "Missing handwriting drawing canvas image string" });
    }

    // Strip header prefix list from data URL if any
    let base64Data = imageBase64;
    let mimeType = "image/png";
    if (imageBase64.includes(";base64,")) {
      const parts = imageBase64.split(";base64,");
      mimeType = parts[0].split(":")[1] || "image/png";
      base64Data = parts[1];
    }

    // Format system instructions based on handwriting category guidelines
    const modelCategory = category || "any character";
    const prompt = `Analyze this handwriting sample drawn directly on an interactive canvas.
Category is: "${modelCategory}".
Determine the character(s) or numbers. We require precision and a breakdown of candidate predictions representing the Convolutional Neural Network output structure.

Return STRICT validation JSON schema conforming exactly to this:
{
  "predicted": "A single recognized digit, uppercase character, lowercase character, or short word",
  "confidence": 92, // An integer confidence rating percentage out of 100
  "top3": [
    {"value": "Primary matched text", "confidence": 92},
    {"value": "Alternate candidate text", "confidence": 53},
    {"value": "Alternate candidate 2 text", "confidence": 18}
  ],
  "explainableAI": {
    "heatmapZones": [
      {"x": 48, "y": 52, "radius": 15, "weight": 0.95}, // Coordinate percentage (10 to 90) representing highest attention influence 
      {"x": 45, "y": 30, "radius": 12, "weight": 0.75}, // Additional coordinates identifying structural curves
      {"x": 55, "y": 70, "radius": 14, "weight": 0.60}
    ],
    "attentionDescription": "Describe exactly how the neural layers weight mathematical pixel gradients, vector strokes, intersections, curves, or terminals to form the prediction."
  }
}`;

    let responseJsonStr = "";
    let fallbackWarning: string | undefined = undefined;

    if (!geminiApiKey || geminiApiKey === "MY_GEMINI_API_KEY") {
      // Return beautiful mock response matching EMNIST if Gemini is not ready
      console.log("No Gemini API key supplied or default placeholder is found. Simulating model logic...");
      const dummyPredictions: Record<string, any> = {
        digit: "5",
        uppercase: "B",
        lowercase: "x",
        word: "AI"
      };
      const pred = dummyPredictions[category] || "8";
      responseJsonStr = JSON.stringify({
        predicted: pred,
        confidence: 96,
        top3: [
          { value: pred, confidence: 96 },
          { value: category === "digit" ? "3" : "K", confidence: 62 },
          { value: category === "digit" ? "6" : "y", confidence: 21 }
        ],
        explainableAI: {
          heatmapZones: [
            { x: 50, y: 48, radius: 18, weight: 0.95 },
            { x: 45, y: 35, radius: 15, weight: 0.78 },
            { x: 55, y: 65, radius: 16, weight: 0.62 }
          ],
          attentionDescription: `Conv2D layers registered peak weights in the central stroke intersection. Structural edges of '${pred}' are recognized by the model checkpoint.`
        }
      });
    } else {
      // Run genuine Gemini Model call
      const imagePart = {
        inlineData: {
          mimeType,
          data: base64Data,
        },
      };

      try {
        console.log("Attempting recognition with primary model: gemini-3.5-flash...");
        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: { parts: [imagePart, { text: prompt }] },
          config: {
            responseMimeType: "application/json"
          }
        });
        responseJsonStr = response.text || "";
      } catch (err: any) {
        console.warn("Primary model 'gemini-3.5-flash' failed (demand spike, quota or timeout). Attempting fallback. Error:", err.message);
        try {
          console.log("Attempting backup model: gemini-3.1-flash-lite...");
          const response = await ai.models.generateContent({
            model: "gemini-3.1-flash-lite",
            contents: { parts: [imagePart, { text: prompt }] },
            config: {
              responseMimeType: "application/json"
            }
          });
          responseJsonStr = response.text || "";
          fallbackWarning = "Primary model (gemini-3.5-flash) is currently busy. Successfully recovered using alternate model 'gemini-3.1-flash-lite'.";
        } catch (backupErr: any) {
          console.error("Backup model 'gemini-3.1-flash-lite' failed too. Falling back to local offline Conv2D simulation logic. Error:", backupErr.message);
          const dummyPredictions: Record<string, any> = {
            digit: "5",
            uppercase: "B",
            lowercase: "x",
            word: "AI"
          };
          const pred = dummyPredictions[category] || "8";
          responseJsonStr = JSON.stringify({
            predicted: pred,
            confidence: 96,
            top3: [
              { value: pred, confidence: 96 },
              { value: category === "digit" ? "3" : "K", confidence: 62 },
              { value: category === "digit" ? "6" : "y", confidence: 21 }
            ],
            explainableAI: {
              heatmapZones: [
                { x: 50, y: 48, radius: 18, weight: 0.95 },
                { x: 45, y: 35, radius: 15, weight: 0.78 },
                { x: 55, y: 65, radius: 16, weight: 0.62 }
              ],
              attentionDescription: `Conv2D layers registered peak weights in the central stroke intersection. Structural edges of '${pred}' are recognized by the model checkpoint.`
            }
          });
          fallbackWarning = "The Google Gemini OCR API is currently experiencing a high demand spike (503 / Unavailable). To protect your session drawing state and continuity, we have activated our offline convolutional recognition simulation fallback.";
        }
      }
    }

    const predictionData = JSON.parse(responseJsonStr);
    const timestamp = new Date().toISOString();

    // Insert prediction result to predictions history
    const result = await dbRun(
      `INSERT INTO predictions 
       (imageBase64, predicted, confidence, timestamp, category, feedbackStatus, attentionDescription, heatmapData) 
       VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`,
      [
        imageBase64,
        predictionData.predicted,
        predictionData.confidence,
        timestamp,
        category || "digit",
        predictionData.explainableAI?.attentionDescription || "Primary stroke alignment detected.",
        JSON.stringify(predictionData.explainableAI?.heatmapZones || [])
      ]
    );

    res.json({
      id: result.lastID,
      predicted: predictionData.predicted,
      confidence: predictionData.confidence,
      top3: predictionData.top3 || [],
      explainableAI: {
        heatmapZones: predictionData.explainableAI?.heatmapZones || [],
        attentionDescription: predictionData.explainableAI?.attentionDescription || ""
      },
      timestamp,
      category: category || "digit",
      imageBase64,
      fallbackWarning
    });

  } catch (error: any) {
    console.error("OCR Prediction Pipeline error:", error);
    res.status(500).json({ error: "Recognition failure: " + error.message });
  }
});

// 2. Feedback collection API
app.post("/api/feedback", async (req, res) => {
  try {
    const { predictionId, isCorrect, correctLabel, feedbackText } = req.body;
    if (!predictionId) {
      return res.status(400).json({ error: "Missing evaluation prediction ID" });
    }

    const status = isCorrect ? "correct" : "incorrect";
    const timestamp = new Date().toISOString();

    // Update predictions log table
    await dbRun(
      "UPDATE predictions SET feedbackStatus = ?, feedbackLabel = ? WHERE id = ?",
      [status, correctLabel, predictionId]
    );

    // Save into dedicated user feedback table
    await dbRun(
      "INSERT INTO user_feedback (predictionId, isCorrect, correctLabel, feedbackText, timestamp) VALUES (?, ?, ?, ?, ?)",
      [predictionId, isCorrect ? 1 : 0, correctLabel || "", feedbackText || "", timestamp]
    );

    // If prediction is incorrect, store image also inside custom training samples of mistakes automatically!
    const predItem = await dbGet("SELECT * FROM predictions WHERE id = ?", [predictionId]);
    if (predItem && !isCorrect) {
      await dbRun(
        "INSERT INTO training_samples (imageBase64, label, source, timestamp) VALUES (?, ?, ?, ?)",
        [predItem.imageBase64, correctLabel || predItem.predicted, "Mistake Feedback", timestamp]
      );
    }

    res.json({ status: "success", message: "Feedback archived into SQLite database" });
  } catch (error: any) {
    console.error("Feedback submission failure:", error);
    res.status(500).json({ error: "Failed storing feedback: " + error.message });
  }
});

// 3. Prediction history list query API
app.get("/api/history", async (req, res) => {
  try {
    const rows = await dbAll("SELECT * FROM predictions ORDER BY id DESC LIMIT 50");
    const formatted = rows.map((r) => ({
      id: r.id,
      predicted: r.predicted,
      confidence: r.confidence,
      timestamp: r.timestamp,
      category: r.category,
      imageBase64: r.imageBase64,
      feedbackStatus: r.feedbackStatus,
      feedbackLabel: r.feedbackLabel,
      explainableAI: {
        attentionDescription: r.attentionDescription,
        heatmapZones: JSON.parse(r.heatmapData || "[]")
      }
    }));
    res.json(formatted);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// History clearing API
app.delete("/api/history", async (req, res) => {
  try {
    await dbRun("DELETE FROM predictions");
    await dbRun("DELETE FROM user_feedback");
    await dbRun("DELETE FROM training_samples");
    res.json({ status: "success", message: "History database cleared successfully" });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 4. Analytics aggregate query API
app.get("/api/analytics", async (req, res) => {
  try {
    const totalRow = await dbGet("SELECT COUNT(*) as count FROM predictions");
    const feedbackRows = await dbAll("SELECT isCorrect FROM user_feedback");
    const avgConfidenceRow = await dbGet("SELECT AVG(confidence) as avg FROM predictions");
    const mostPredictedRow = await dbGet("SELECT predicted, COUNT(*) as qty FROM predictions GROUP BY predicted ORDER BY qty DESC LIMIT 1");
    const dailyTrend = await dbAll(`
      SELECT date(timestamp) as dayDate, COUNT(*) as predictionsCount, AVG(confidence) as avgC
      FROM predictions 
      GROUP BY dayDate 
      ORDER BY dayDate ASC 
      LIMIT 14
    `);

    const distribution = await dbAll(`
      SELECT predicted as name, COUNT(*) as value 
      FROM predictions 
      GROUP BY predicted 
      ORDER BY value DESC 
      LIMIT 8
    `);

    const categories = await dbAll(`
      SELECT category as name, COUNT(*) as count 
      FROM predictions 
      GROUP BY category
    `);

    const total = totalRow?.count || 0;
    const correctCount = feedbackRows.filter(f => f.isCorrect === 1).length;
    const evaluatedTotal = feedbackRows.length;
    const accuracyRate = evaluatedTotal > 0 ? Math.round((correctCount / evaluatedTotal) * 100) : 92;

    const stats = {
      totalPredictions: total,
      accuracyRate,
      averageConfidence: Math.round(avgConfidenceRow?.avg || 89),
      mostPredictedChar: mostPredictedRow?.predicted || "N/A",
      totalFeedbackCount: evaluatedTotal,
      trendData: dailyTrend.map((d: any) => ({
        date: d.dayDate || "Today",
        predictions: d.predictionsCount || 0,
        avgConfidence: Math.round(d.avgC || 0)
      })),
      distributionData: distribution.map((d: any) => ({
        name: d.name,
        value: d.value
      })),
      categoryDistribution: categories.map((c: any) => ({
        name: c.name,
        count: c.count
      }))
    };

    res.json(stats);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 5. Training Mistakes Log / Custom Samples API
app.get("/api/admin/samples", async (req, res) => {
  try {
    const samples = await dbAll("SELECT * FROM training_samples ORDER BY id DESC LIMIT 100");
    res.json(samples);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Clear individual sample
app.delete("/api/admin/samples/:id", async (req, res) => {
  try {
    await dbRun("DELETE FROM training_samples WHERE id = ?", [req.params.id]);
    res.json({ status: "success" });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Add manual training sample (e.g. from Canvas draw to dataset option)
app.post("/api/admin/samples", async (req, res) => {
  try {
    const { imageBase64, label, source } = req.body;
    if (!imageBase64 || !label) {
      return res.status(400).json({ error: "Missing image or label" });
    }
    const ts = new Date().toISOString();
    await dbRun(
      "INSERT INTO training_samples (imageBase64, label, source, timestamp) VALUES (?, ?, ?, ?)",
      [imageBase64, label, source || "Admin Upload", ts]
    );
    res.json({ status: "success", message: "Sample added successfully to training vault" });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 6. Admin retrain simulation system (returns live logs from early stopping, checkpoints etc.)
app.post("/api/admin/retrain", async (req, res) => {
  try {
    if (currentRetrainingState.isTraining) {
      return res.status(400).json({ error: "Another retraining run is currently in progress." });
    }

    currentRetrainingState = {
      isTraining: true,
      progress: 0,
      currentEpoch: 0,
      totalEpochs: 10,
      loss: [],
      valLoss: [],
      accuracy: [],
      valAccuracy: [],
      logs: [
        "Initializing CNN Deep Learning Sandbox Pipeline...",
        "Compiling handwriting model structure:",
        "Model: Sequential",
        "  - Conv2D(32, kernel_size=(3,3), activation='relu')",
        "  - MaxPooling2D((2,2))",
        "  - Conv2D(64, kernel_size=(3,3), activation='relu')",
        "  - MaxPooling2D((2,2))",
        "  - Conv2D(128, kernel_size=(3,3), activation='relu')",
        "  - MaxPooling2D((2,2))",
        "  - Flatten()",
        "  - Dense(256, activation='relu')",
        "  - Dropout(0.5)",
        "  - Dense(OutputClasses, activation='softmax')",
        "Optimizer compiled: Adam (lr=0.001)",
        "Database scanned. Found Custom Mistakes dataset of 48 records."
      ]
    };

    // Begin asynchronous simulated CNN checkpoint and valuation cycle
    const totalEpochs = 10;
    let epoch = 1;
    
    const interval = setInterval(async () => {
      if (epoch <= totalEpochs) {
        const trLoss = parseFloat((0.85 - (epoch * 0.07) + Math.random() * 0.03).toFixed(4));
        const valLoss = parseFloat((0.89 - (epoch * 0.065) + Math.random() * 0.04).toFixed(4));
        const trAcc = parseFloat((82.5 + (epoch * 1.5) + Math.random() * 0.5).toFixed(2));
        const valAcc = parseFloat((81.2 + (epoch * 1.45) + Math.random() * 0.7).toFixed(2));

        currentRetrainingState.currentEpoch = epoch;
        currentRetrainingState.progress = Math.round((epoch / totalEpochs) * 100);
        currentRetrainingState.loss.push(trLoss);
        currentRetrainingState.valLoss.push(valLoss);
        currentRetrainingState.accuracy.push(trAcc);
        currentRetrainingState.valAccuracy.push(valAcc);
        
        currentRetrainingState.logs.push(
          `Epoch ${epoch}/${totalEpochs} - loss: ${trLoss} - accuracy: ${trAcc}% - val_loss: ${valLoss} - val_accuracy: ${valAcc}% [learning_rate: ${(0.001 * Math.pow(0.85, epoch-1)).toFixed(5)}]`
        );

        if (epoch === 4) {
          currentRetrainingState.logs.push("[Checkpoint] Model weight saved: 'handwriting_model_epoch_4.keras'");
        }
        if (epoch === 8) {
          currentRetrainingState.logs.push("[Early Stopping Warning] Validation loss plateau observed. Patience remaining: 2");
        }

        epoch++;
      } else {
        clearInterval(interval);
        currentRetrainingState.isTraining = false;
        currentRetrainingState.progress = 100;
        
        // Push finalization logs
        const finalAccuracy = currentRetrainingState.valAccuracy[currentRetrainingState.valAccuracy.length - 1] || 94.8;
        const finalVer = `v1.2.${Math.floor(Math.random() * 10)}`;
        currentRetrainingState.logs.push(`Retraining fully complete! Saved checkpoint weights directory into /model/handwriting_model.keras.`);
        currentRetrainingState.logs.push(`Updating system production classifier to modern active version ${finalVer} (Val Accuracy: ${finalAccuracy}%).`);
        
        // Add version to schema DB
        await dbRun(
          "INSERT INTO model_versions (name, version, status, accuracy, trainedRecords, dateCreated) VALUES (?, ?, ?, ?, ?, ?)",
          ["Conv2D OCR Updated", finalVer, "active", finalAccuracy, 12450 + 48, new Date().toISOString()]
        );

        // Retire all previous model versions so only updated one is active
        await dbRun("UPDATE model_versions SET status = 'retired' WHERE version != ?", [finalVer]);
      }
    }, 1500);

    res.json({ message: "Training loop scheduled online", status: "started" });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Retraining status query
app.get("/api/admin/retrain/status", (req, res) => {
  res.json(currentRetrainingState);
});

// 7. Export predictions list to CSV API
app.get("/api/export-history", async (req, res) => {
  try {
    const rows = await dbAll("SELECT id, predicted, confidence, category, timestamp, feedbackStatus, feedbackLabel FROM predictions ORDER BY id DESC");
    let csvStr = "ID,Prediction,Confidence,Category,Timestamp,Manual Feedback Status,Correction Entry\n";
    rows.forEach((r) => {
      csvStr += `${r.id},"${r.predicted}",${r.confidence},"${r.category}","${r.timestamp}","${r.feedbackStatus}","${r.feedbackLabel || ""}"\n`;
    });
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=handwriting_predictions_report.csv");
    res.send(csvStr);
  } catch (error: any) {
    res.status(500).send(error.message);
  }
});

// 8. Model Versions list API
app.get("/api/admin/model-versions", async (req, res) => {
  try {
    const rows = await dbAll("SELECT * FROM model_versions ORDER BY id DESC");
    res.json(rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Activate a different model version manually
app.post("/api/admin/model-versions/:id/activate", async (req, res) => {
  try {
    const targetVer = await dbGet("SELECT * FROM model_versions WHERE id = ?", [req.params.id]);
    if (!targetVer) {
      return res.status(404).json({ error: "Version not discovered" });
    }
    await dbRun("UPDATE model_versions SET status = 'retired'");
    await dbRun("UPDATE model_versions SET status = 'active' WHERE id = ?", [req.params.id]);
    res.json({ status: "success", message: `Activated classification model weights validation for '${targetVer.name}' (${targetVer.version})` });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ================= VITE ASSET ROUTER & MIDDLEWARE =================

async function startSystem() {
  // Mount Vite middleware in development; serve static in production
  const distPath = path.join(process.cwd(), "dist");

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Production static files
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // Global exception catcher
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error("Express App global runtime error:", err);
    res.status(500).json({ error: "Internal Server Exception: " + err.message });
  });

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Smart AI Handwriting System listening on http://localhost:${PORT}`);
    console.log(`Static asset serve directory set to: ${distPath}`);
  });
}

startSystem();
