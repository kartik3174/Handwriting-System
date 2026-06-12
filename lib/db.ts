import fs from "fs";
import path from "path";

export interface Prediction {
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
}

export interface Feedback {
  id: number;
  predictionId: number;
  isCorrect: number;
  correctLabel: string;
  feedbackText: string;
  timestamp: string;
}

export interface TrainingSample {
  id: number;
  imageBase64: string;
  label: string;
  source: string;
  timestamp: string;
}

export interface ModelVersion {
  id: number;
  name: string;
  version: string;
  status: string;
  accuracy: number;
  trainedRecords: number;
  dateCreated: string;
}

export interface DBData {
  predictions: Prediction[];
  user_feedback: Feedback[];
  training_samples: TrainingSample[];
  model_versions: ModelVersion[];
}

// Global in-memory DB state for Serverless Vercel function instances
let memoryDb: DBData = {
  predictions: [],
  user_feedback: [],
  training_samples: [],
  model_versions: []
};

// Vercel Serverless environment has a read-only filesystem except for '/tmp'.
// For local development, we persist to process.cwd() (project root) so files are visible.
const DB_PATH = process.env.VERCEL
  ? path.join("/tmp", "handwriting_system.json")
  : path.join(process.cwd(), "handwriting_system.json");

// Seed function to initialize database state with sample data
function seedDatabase() {
  const today = new Date().toISOString();
  
  memoryDb.model_versions = [
    {
      id: 1,
      name: "Conv2D OCR Core",
      version: "v1.0.0",
      status: "active",
      accuracy: 94.2,
      trainedRecords: 12450,
      dateCreated: today
    },
    {
      id: 2,
      name: "EMNIST Expansion Alpha",
      version: "v1.1.0-rc1",
      status: "training",
      accuracy: 91.8,
      trainedRecords: 8500,
      dateCreated: today
    }
  ];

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
    const seedDate = new Date();
    seedDate.setHours(seedDate.getHours() - (seedData.length - i) * 3);
    const ts = seedDate.toISOString();

    const seedHeatmap = JSON.stringify([
      { x: 50 + (Math.random() - 0.5) * 20, y: 50 + (Math.random() - 0.5) * 20, radius: 18, weight: 0.9 },
      { x: 45 + (Math.random() - 0.5) * 20, y: 35 + (Math.random() - 0.5) * 20, radius: 15, weight: 0.75 },
      { x: 55 + (Math.random() - 0.5) * 20, y: 65 + (Math.random() - 0.5) * 20, radius: 15, weight: 0.6 }
    ]);

    const predictionId = i + 1;
    memoryDb.predictions.push({
      id: predictionId,
      imageBase64: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100'><text x='35' y='65' font-family='sans-serif' font-size='40' fill='white'>" + item.predicted + "</text></svg>",
      predicted: item.predicted,
      confidence: item.confidence,
      timestamp: ts,
      category: item.category,
      feedbackStatus: item.flag,
      feedbackLabel: item.label,
      attentionDescription: `The neural network registered strong activation regions along the intersection lines and stroke terminations corresponding to '${item.predicted}'.`,
      heatmapData: seedHeatmap
    });

    if (item.flag === "incorrect") {
      memoryDb.user_feedback.push({
        id: memoryDb.user_feedback.length + 1,
        predictionId,
        isCorrect: 0,
        correctLabel: item.label,
        feedbackText: "Mistook q for g due to missing tail curve",
        timestamp: ts
      });
      // Mistakes are added to training samples
      memoryDb.training_samples.push({
        id: memoryDb.training_samples.length + 1,
        imageBase64: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100'><text x='35' y='65' font-family='sans-serif' font-size='40' fill='white'>" + item.predicted + "</text></svg>",
        label: item.label,
        source: "Mistake Feedback",
        timestamp: ts
      });
    } else if (item.flag === "correct") {
      memoryDb.user_feedback.push({
        id: memoryDb.user_feedback.length + 1,
        predictionId,
        isCorrect: 1,
        correctLabel: item.label,
        feedbackText: "Excellent prediction, matching the drawing perfectly.",
        timestamp: ts
      });
    }
  }
}

// Load database from JSON file
export function loadDb() {
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, "utf8");
      memoryDb = JSON.parse(raw);
      // Ensure properties are properly initialized
      memoryDb.predictions = memoryDb.predictions || [];
      memoryDb.user_feedback = memoryDb.user_feedback || [];
      memoryDb.training_samples = memoryDb.training_samples || [];
      memoryDb.model_versions = memoryDb.model_versions || [];
      console.log("Connected to persistent JSON database at", DB_PATH);
    } else {
      seedDatabase();
      saveDb();
      console.log("Initialized and seeded new JSON database at", DB_PATH);
    }
  } catch (e) {
    console.error("Failed to load JSON database, falling back to in-memory:", e);
    if (memoryDb.model_versions.length === 0) {
      seedDatabase();
    }
  }
}

// Save database to JSON file
export function saveDb() {
  try {
    const dir = path.dirname(DB_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DB_PATH, JSON.stringify(memoryDb, null, 2), "utf8");
  } catch (e) {
    console.error("Failed to commit write to JSON persistent file:", e);
  }
}

// Initialize database on import
loadDb();

// --- Storage Abstraction Layer Methods ---
// NOTE: To migrate this storage layer to Supabase or Vercel Postgres:
// 1. Install your client dependency (e.g. `@supabase/supabase-js` or `@vercel/postgres` or `prisma`).
// 2. Initialize the client using environment variables.
// 3. Replace the local array mutations below with DB queries (e.g. `INSERT INTO predictions...`).

export async function getPredictions(): Promise<Prediction[]> {
  /* 
    MIGRATION TO POSTGRES / SUPABASE:
    const { data, error } = await supabase.from('predictions').select('*').order('id', { ascending: false });
    return data;
  */
  loadDb(); // reload to get latest writes if other functions wrote
  return [...memoryDb.predictions].sort((a, b) => b.id - a.id);
}

export async function getPredictionById(id: number): Promise<Prediction | undefined> {
  /*
    MIGRATION TO POSTGRES / SUPABASE:
    const { data } = await supabase.from('predictions').select('*').eq('id', id).single();
    return data;
  */
  loadDb();
  return memoryDb.predictions.find(p => p.id === id);
}

export async function savePrediction(prediction: Omit<Prediction, "id">): Promise<Prediction> {
  /*
    MIGRATION TO POSTGRES / SUPABASE:
    const { data } = await supabase.from('predictions').insert([prediction]).select().single();
    return data;
  */
  loadDb();
  const id = memoryDb.predictions.length ? Math.max(...memoryDb.predictions.map(p => p.id)) + 1 : 1;
  const newPrediction: Prediction = {
    ...prediction,
    id
  };
  memoryDb.predictions.push(newPrediction);
  saveDb();
  return newPrediction;
}

export async function updatePredictionFeedback(id: number, status: string, label: string): Promise<boolean> {
  /*
    MIGRATION TO POSTGRES / SUPABASE:
    const { error } = await supabase.from('predictions').update({ feedbackStatus: status, feedbackLabel: label }).eq('id', id);
    return !error;
  */
  loadDb();
  const pred = memoryDb.predictions.find(p => p.id === id);
  if (pred) {
    pred.feedbackStatus = status;
    pred.feedbackLabel = label;
    saveDb();
    return true;
  }
  return false;
}

export async function saveFeedback(feedback: Omit<Feedback, "id">): Promise<Feedback> {
  /*
    MIGRATION TO POSTGRES / SUPABASE:
    const { data } = await supabase.from('user_feedback').insert([feedback]).select().single();
    return data;
  */
  loadDb();
  const id = memoryDb.user_feedback.length ? Math.max(...memoryDb.user_feedback.map(uf => uf.id)) + 1 : 1;
  const newFeedback: Feedback = {
    ...feedback,
    id
  };
  memoryDb.user_feedback.push(newFeedback);
  saveDb();
  return newFeedback;
}

export async function getSamples(): Promise<TrainingSample[]> {
  /*
    MIGRATION TO POSTGRES / SUPABASE:
    const { data } = await supabase.from('training_samples').select('*').order('id', { ascending: false });
    return data;
  */
  loadDb();
  return [...memoryDb.training_samples].sort((a, b) => b.id - a.id);
}

export async function saveSample(sample: Omit<TrainingSample, "id">): Promise<TrainingSample> {
  /*
    MIGRATION TO POSTGRES / SUPABASE:
    const { data } = await supabase.from('training_samples').insert([sample]).select().single();
    return data;
  */
  loadDb();
  const id = memoryDb.training_samples.length ? Math.max(...memoryDb.training_samples.map(ts => ts.id)) + 1 : 1;
  const newSample: TrainingSample = {
    ...sample,
    id
  };
  memoryDb.training_samples.push(newSample);
  saveDb();
  return newSample;
}

export async function deleteSample(id: number): Promise<boolean> {
  /*
    MIGRATION TO POSTGRES / SUPABASE:
    const { error } = await supabase.from('training_samples').delete().eq('id', id);
    return !error;
  */
  loadDb();
  const initialLength = memoryDb.training_samples.length;
  memoryDb.training_samples = memoryDb.training_samples.filter(ts => ts.id !== id);
  if (memoryDb.training_samples.length < initialLength) {
    saveDb();
    return true;
  }
  return false;
}

export async function getModelVersions(): Promise<ModelVersion[]> {
  /*
    MIGRATION TO POSTGRES / SUPABASE:
    const { data } = await supabase.from('model_versions').select('*').order('id', { ascending: false });
    return data;
  */
  loadDb();
  return [...memoryDb.model_versions].sort((a, b) => b.id - a.id);
}

export async function activateModelVersion(id: number): Promise<boolean> {
  /*
    MIGRATION TO POSTGRES / SUPABASE:
    // Run as atomic transaction or multi-query updates:
    await supabase.from('model_versions').update({ status: 'retired' }).neq('id', id);
    await supabase.from('model_versions').update({ status: 'active' }).eq('id', id);
  */
  loadDb();
  const exists = memoryDb.model_versions.some(mv => mv.id === id);
  if (!exists) return false;
  memoryDb.model_versions.forEach(mv => {
    if (mv.id === id) {
      mv.status = "active";
    } else {
      mv.status = "retired";
    }
  });
  saveDb();
  return true;
}

export async function addModelVersion(modelVersion: Omit<ModelVersion, "id">): Promise<ModelVersion> {
  /*
    MIGRATION TO POSTGRES / SUPABASE:
    const { data } = await supabase.from('model_versions').insert([modelVersion]).select().single();
    if (modelVersion.status === 'active') {
      await supabase.from('model_versions').update({ status: 'retired' }).neq('id', data.id);
    }
    return data;
  */
  loadDb();
  const id = memoryDb.model_versions.length ? Math.max(...memoryDb.model_versions.map(mv => mv.id)) + 1 : 1;
  const newVersion: ModelVersion = {
    ...modelVersion,
    id
  };
  memoryDb.model_versions.push(newVersion);
  if (modelVersion.status === "active") {
    memoryDb.model_versions.forEach(mv => {
      if (mv.id !== id) {
        mv.status = "retired";
      }
    });
  }
  saveDb();
  return newVersion;
}

export async function clearHistory(): Promise<void> {
  /*
    MIGRATION TO POSTGRES / SUPABASE:
    await supabase.from('predictions').delete().neq('id', 0);
    await supabase.from('user_feedback').delete().neq('id', 0);
    await supabase.from('training_samples').delete().neq('id', 0);
  */
  loadDb();
  memoryDb.predictions = [];
  memoryDb.user_feedback = [];
  memoryDb.training_samples = [];
  saveDb();
}

export async function getAnalytics(): Promise<any> {
  loadDb();
  const predictions = memoryDb.predictions;
  const feedback = memoryDb.user_feedback;

  const total = predictions.length;
  const correctCount = feedback.filter(f => f.isCorrect === 1).length;
  const evaluatedTotal = feedback.length;
  const accuracyRate = evaluatedTotal > 0 ? Math.round((correctCount / evaluatedTotal) * 100) : 92;

  const sumConfidence = predictions.reduce((acc, p) => acc + p.confidence, 0);
  const averageConfidence = total > 0 ? Math.round(sumConfidence / total) : 89;

  let mostPredictedChar = "N/A";
  if (total > 0) {
    const counts: Record<string, number> = {};
    predictions.forEach(p => {
      counts[p.predicted] = (counts[p.predicted] || 0) + 1;
    });
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    if (sorted.length > 0) {
      mostPredictedChar = sorted[0][0];
    }
  }

  const trendMap: Record<string, { count: number; sumConf: number }> = {};
  predictions.forEach(p => {
    const dateStr = p.timestamp ? p.timestamp.substring(0, 10) : new Date().toISOString().substring(0, 10);
    if (!trendMap[dateStr]) {
      trendMap[dateStr] = { count: 0, sumConf: 0 };
    }
    trendMap[dateStr].count += 1;
    trendMap[dateStr].sumConf += p.confidence;
  });

  const trendData = Object.entries(trendMap)
    .map(([date, data]) => ({
      date,
      predictions: data.count,
      avgConfidence: Math.round(data.sumConf / data.count)
    }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14);

  if (trendData.length === 0) {
    trendData.push({
      date: new Date().toISOString().substring(0, 10),
      predictions: 0,
      avgConfidence: 0
    });
  }

  const distCounts: Record<string, number> = {};
  predictions.forEach(p => {
    distCounts[p.predicted] = (distCounts[p.predicted] || 0) + 1;
  });
  const distributionData = Object.entries(distCounts)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  const catCounts: Record<string, number> = {};
  predictions.forEach(p => {
    catCounts[p.category] = (catCounts[p.category] || 0) + 1;
  });
  const categoryDistribution = Object.entries(catCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  return {
    totalPredictions: total,
    accuracyRate,
    averageConfidence,
    mostPredictedChar,
    totalFeedbackCount: evaluatedTotal,
    trendData,
    distributionData,
    categoryDistribution
  };
}
