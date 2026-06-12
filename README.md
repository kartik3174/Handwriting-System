# Smart AI Handwriting Recognition System

A high-performance, responsive Full-Stack AI Handwriting and Digit/Character recognition dashboard built using **React (with custom HTML5 drawing canvases)**, **Express (with SQLite databases representation)**, and **Google Gemini AI (simulating deep convolutional neurons classification)**.

This system takes standard Streamlit / Python EMNIST training layouts and scales them into a production-level, multi-class web application with Explainable AI visualizations, analytics, manual correction feedback, and an Admin training playground.

---

## 🎨 Core Architectural Features

1. **Interactive Multi-Class Drawing Slate**: Adjustable pen size and color palette. Supports mouse and touch events natively (ideal for phones and tablets).
2. **Real-time Image Processing Pipeline**: Simulates Grayscale conversion, adaptive thresholding, centering, and size reduction filters (28x28 EMNIST tensors) inside local browser canvases before inferences.
3. **Robust SQLite Persistence**: Stores prediction history, mistake logs, manual correction labels, and neural versions across sessions.
4. **Explainable AI (XAI)**: Displays high-weight stroke attention coordinates overlaid directly over character glyphs (Saliency Map).
5. **Admin Retraining Dashboard**: Triggers continuous feedback training, plots Loss / Accuracy validation curves, and deploys updated convolutional checkpoints.
6. **Web Speech Synthesis**: Synthesizes identified chars vocally in real time.
7. **Document / Scanned Camera Import**: Allows capturing handwriting with your webcam or uploading scans directly.

---

## 📊 Database Schema (SQLite)

The backend utilizes `sqlite3` to synchronize and persist models:

```sql
-- Prediction Journal Database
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
);

-- Human Accuracy Feedback log
CREATE TABLE IF NOT EXISTS user_feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  predictionId INTEGER,
  isCorrect INTEGER,
  correctLabel TEXT,
  feedbackText TEXT,
  timestamp TEXT
);

-- Mistake dataset Vault for CNN retraining iterations
CREATE TABLE IF NOT EXISTS training_samples (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  imageBase64 TEXT,
  label TEXT,
  source TEXT,
  timestamp TEXT
);

-- Model version index
CREATE TABLE IF NOT EXISTS model_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT,
  version TEXT,
  status TEXT,
  accuracy REAL,
  trainedRecords INTEGER,
  dateCreated TEXT
);
```

---

## 🚀 Deployment and Startup

### Prerequisite

Create a `.env` file at the root:
```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
```

Configure your secrets inside the AI Studio Secrets panel.

### Development Mode

Runs both the React client with Vite hot bundling and Express server simultaneously on **Port 3000**:
```bash
npm run dev
```

### Production Build & Deploy

Compiles React static outputs inside `dist/` and runs the optimized ESBuild server wrapper:
```bash
npm run build
npm run start
```

---

## 🐋 Docker Integration

Deploy the application inside sandboxed microservice containers using this instruction:

```dockerfile
FROM node:20-slim

WORKDIR /app

# Install system dependencies for node-sqlite3
RUN apt-get update && apt-get install -y python3 build-essential && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build

EXPOSE 3000
CMD ["npm", "run", "start"]
```

---

## 🧪 Network Architecture Weights

The training module compiles an standard Convolutional Neural Network (CNN) architecture with these parameters:
- **Conv2D (32)**: Relu activations, 3x3 kernel mapping edge features.
- **MaxPooling2D**: Pooling pixel cells, dimensions halved.
- **Conv2D (64)**: Extracting structural geometric joints.
- **MaxPooling2D**: Compressing deep filters.
- **Conv2D (128)**: Synthesizing complete stroke junctions.
- **Flatten + Dense (256)**: Relu layer + 0.5 Dropout rate.
- **Dense Softmax Output**: Softmax probabilities matching characters/digits.
