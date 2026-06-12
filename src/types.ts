// Shared visual and data models for Smart AI Handwriting Recognition System

export interface TopPrediction {
  value: string;
  confidence: number;
}

export interface HeatmapZone {
  x: number; // 0 to 100 percentage
  y: number; // 0 to 100 percentage
  radius: number; // Radius of visual focus
  weight: number; // 0 to 1 intensity weight
}

export interface ExplainableAI {
  heatmapZones: HeatmapZone[];
  attentionDescription: string;
}

export interface PredictionResponse {
  id?: number;
  predicted: string;
  confidence: number;
  top3: TopPrediction[];
  explainableAI: ExplainableAI;
  timestamp: string;
  category: 'digit' | 'uppercase' | 'lowercase' | 'word';
  imageBase64: string;
  fallbackWarning?: string;
}

export interface PredictionHistoryItem extends PredictionResponse {
  id: number;
  feedbackStatus?: 'correct' | 'incorrect' | 'pending';
  feedbackLabel?: string;
}

export interface FeedbackSubmission {
  predictionId: number;
  isCorrect: boolean;
  correctLabel: string;
  feedbackText: string;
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
  status: 'active' | 'retired' | 'training';
  accuracy: number;
  trainedRecords: number;
  dateCreated: string;
}

export interface AnalyticsStats {
  totalPredictions: number;
  accuracyRate: number; // percentage
  averageConfidence: number; // percentage
  mostPredictedChar: string;
  totalFeedbackCount: number;
  trendData: { date: string; predictions: number; avgConfidence: number }[];
  distributionData: { name: string; value: number }[];
  categoryDistribution: { name: string; count: number }[];
}

export interface RetrainStatus {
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
