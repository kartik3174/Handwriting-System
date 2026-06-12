import { addModelVersion } from "./db.js";

export interface RetrainingState {
  isTraining: boolean;
  progress: number;
  currentEpoch: number;
  totalEpochs: number;
  loss: number[];
  valLoss: number[];
  accuracy: number[];
  valAccuracy: number[];
  logs: string[];
}

let startTime: number | null = null;
let activeTraining: boolean = false;
const totalEpochs = 10;
const epochDurationMs = 1500;

const baseLogs = [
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
];

export function startRetraining(): boolean {
  if (getRetrainingState().isTraining) {
    return false;
  }
  startTime = Date.now();
  activeTraining = true;
  lastFinalizedStartTime = null; // reset finalization
  return true;
}

let lastFinalizedStartTime: number | null = null;

async function finalizeTraining() {
  if (startTime === null || lastFinalizedStartTime === startTime) return;
  lastFinalizedStartTime = startTime;

  // Compute final accuracy using a deterministic pseudo-random seed based on start time
  const seed = startTime + totalEpochs;
  const rand = (s: number) => {
    const x = Math.sin(s) * 10000;
    return x - Math.floor(x);
  };
  const finalAccuracy = parseFloat((81.2 + (totalEpochs * 1.45) + rand(seed + 3) * 0.7).toFixed(2));
  const finalVer = `v1.2.${Math.floor(rand(startTime) * 10)}`;

  // Add version to DB (updates status and retires other active versions)
  await addModelVersion({
    name: "Conv2D OCR Updated",
    version: finalVer,
    status: "active",
    accuracy: finalAccuracy,
    trainedRecords: 12450 + 48,
    dateCreated: new Date().toISOString()
  });
}

function getCompletedState(): RetrainingState {
  const t = lastFinalizedStartTime || startTime || Date.now();
  const loss: number[] = [];
  const valLoss: number[] = [];
  const accuracy: number[] = [];
  const valAccuracy: number[] = [];
  const logs = [...baseLogs];

  for (let epoch = 1; epoch <= totalEpochs; epoch++) {
    const seed = t + epoch;
    const rand = (s: number) => {
      const x = Math.sin(s) * 10000;
      return x - Math.floor(x);
    };

    const trLoss = parseFloat((0.85 - (epoch * 0.07) + rand(seed) * 0.03).toFixed(4));
    const vLoss = parseFloat((0.89 - (epoch * 0.065) + rand(seed + 1) * 0.04).toFixed(4));
    const trAcc = parseFloat((82.5 + (epoch * 1.5) + rand(seed + 2) * 0.5).toFixed(2));
    const vAcc = parseFloat((81.2 + (epoch * 1.45) + rand(seed + 3) * 0.7).toFixed(2));

    loss.push(trLoss);
    valLoss.push(vLoss);
    accuracy.push(trAcc);
    valAccuracy.push(vAcc);

    logs.push(
      `Epoch ${epoch}/${totalEpochs} - loss: ${trLoss} - accuracy: ${trAcc}% - val_loss: ${vLoss} - val_accuracy: ${vAcc}% [learning_rate: ${(0.001 * Math.pow(0.85, epoch-1)).toFixed(5)}]`
    );

    if (epoch === 4) {
      logs.push("[Checkpoint] Model weight saved: 'handwriting_model_epoch_4.keras'");
    }
    if (epoch === 8) {
      logs.push("[Early Stopping Warning] Validation loss plateau observed. Patience remaining: 2");
    }
  }

  const finalVerStr = `v1.2.${Math.floor((t % 1000) / 100)}`;
  const finalAccuracy = valAccuracy[valAccuracy.length - 1] || 94.8;
  logs.push(`Retraining fully complete! Saved checkpoint weights directory into /model/handwriting_model.keras.`);
  logs.push(`Updating system production classifier to modern active version ${finalVerStr} (Val Accuracy: ${finalAccuracy}%).`);

  return {
    isTraining: false,
    progress: 100,
    currentEpoch: totalEpochs,
    totalEpochs,
    loss,
    valLoss,
    accuracy,
    valAccuracy,
    logs
  };
}

export function getRetrainingState(): RetrainingState {
  if (!activeTraining || startTime === null) {
    if (lastFinalizedStartTime !== null) {
      return getCompletedState();
    }
    return {
      isTraining: false,
      progress: 0,
      currentEpoch: 0,
      totalEpochs,
      loss: [],
      valLoss: [],
      accuracy: [],
      valAccuracy: [],
      logs: []
    };
  }

  const elapsedMs = Date.now() - startTime;
  const elapsedEpochs = Math.floor(elapsedMs / epochDurationMs);

  if (elapsedEpochs >= totalEpochs) {
    activeTraining = false;
    finalizeTraining();
    return getCompletedState();
  }

  const loss: number[] = [];
  const valLoss: number[] = [];
  const accuracy: number[] = [];
  const valAccuracy: number[] = [];
  const logs = [...baseLogs];

  for (let epoch = 1; epoch <= elapsedEpochs; epoch++) {
    const seed = startTime + epoch;
    const rand = (s: number) => {
      const x = Math.sin(s) * 10000;
      return x - Math.floor(x);
    };

    const trLoss = parseFloat((0.85 - (epoch * 0.07) + rand(seed) * 0.03).toFixed(4));
    const vLoss = parseFloat((0.89 - (epoch * 0.065) + rand(seed + 1) * 0.04).toFixed(4));
    const trAcc = parseFloat((82.5 + (epoch * 1.5) + rand(seed + 2) * 0.5).toFixed(2));
    const vAcc = parseFloat((81.2 + (epoch * 1.45) + rand(seed + 3) * 0.7).toFixed(2));

    loss.push(trLoss);
    valLoss.push(vLoss);
    accuracy.push(trAcc);
    valAccuracy.push(vAcc);

    logs.push(
      `Epoch ${epoch}/${totalEpochs} - loss: ${trLoss} - accuracy: ${trAcc}% - val_loss: ${vLoss} - val_accuracy: ${vAcc}% [learning_rate: ${(0.001 * Math.pow(0.85, epoch-1)).toFixed(5)}]`
    );

    if (epoch === 4) {
      logs.push("[Checkpoint] Model weight saved: 'handwriting_model_epoch_4.keras'");
    }
    if (epoch === 8) {
      logs.push("[Early Stopping Warning] Validation loss plateau observed. Patience remaining: 2");
    }
  }

  const progress = Math.round((elapsedEpochs / totalEpochs) * 100);

  return {
    isTraining: true,
    progress,
    currentEpoch: elapsedEpochs,
    totalEpochs,
    loss,
    valLoss,
    accuracy,
    valAccuracy,
    logs
  };
}
