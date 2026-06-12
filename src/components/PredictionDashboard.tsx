// PredictionDashboard.tsx renders predictions with confidence level indicators, interactive top choice candidate bar charts, explainable AI maps, and voice synthesis support.
import React, { useState, useId } from "react";
import { 
  Volume2, 
  HelpCircle, 
  ThumbsUp, 
  ThumbsDown, 
  BrainCircuit, 
  RefreshCcw, 
  Eye, 
  Info,
  CheckCircle2,
  AlertTriangle
} from "lucide-react";
import { PredictionResponse, FeedbackSubmission } from "../types";
import { motion, AnimatePresence } from "motion/react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell } from "recharts";

interface PredictionDashboardProps {
  prediction: PredictionResponse | null;
  onFeedbackSubmit: (feedback: FeedbackSubmission) => void;
  isLoading: boolean;
  onClearPrediction: () => void;
}

export default function PredictionDashboard({ 
  prediction, 
  onFeedbackSubmit, 
  isLoading,
  onClearPrediction 
}: PredictionDashboardProps) {
  const [showAttentionOverlay, setShowAttentionOverlay] = useState(true);
  const [feedbackMark, setFeedbackMark] = useState<'correct' | 'incorrect' | null>(null);
  const [feedbackText, setFeedbackText] = useState("");
  const [correctLabel, setCorrectLabel] = useState("");
  const [commentSubmitted, setCommentSubmitted] = useState(false);

  // Synthesize prediction readout vocally using browser TTS
  const speakPrediction = () => {
    if (!prediction) return;
    const utterance = new SpeechSynthesisUtterance(
      `Identified handwriting as ${prediction.predicted} with ${prediction.confidence} percent confidence.`
    );
    window.speechSynthesis.speak(utterance);
  };

  const handleFeedbackMarkSubmit = (isCorrect: boolean) => {
    if (!prediction || !prediction.id) return;
    setFeedbackMark(isCorrect ? 'correct' : 'incorrect');

    const defaultCorrectLabel = isCorrect ? prediction.predicted : "";
    setCorrectLabel(defaultCorrectLabel);
    setCommentSubmitted(false);

    // Initial silent submission of score
    onFeedbackSubmit({
      predictionId: prediction.id,
      isCorrect,
      correctLabel: defaultCorrectLabel,
      feedbackText: "Standard click response log."
    });
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prediction || !prediction.id) return;

    onFeedbackSubmit({
      predictionId: prediction.id,
      isCorrect: feedbackMark === 'correct',
      correctLabel: correctLabel || prediction.predicted,
      feedbackText: feedbackText || "No review comments provided."
    });
    setCommentSubmitted(true);
  };

  const textInputId = useId();
  const labelInputId = useId();

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col items-center justify-center min-h-[380px]">
        <div className="relative w-16 h-16 mb-5">
          <div className="absolute inset-0 rounded-full border-4 border-slate-150 dark:border-slate-800 animate-pulse" />
          <div className="absolute inset-x-0 top-0 h-16 w-16 rounded-full border-t-4 border-slate-900 dark:border-indigo-500 animate-spin" />
        </div>
        <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-lg mb-1.5 animate-pulse">Running Inferences...</h3>
        <p className="text-xs text-slate-400 dark:text-slate-500 text-center max-w-xs leading-relaxed">
          The convolutional filters are parsing bounding box weights, activating dense layers, and predicting EMNIST probabilities.
        </p>
      </div>
    );
  }

  if (!prediction) {
    return (
      <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col items-center justify-center min-h-[380px] text-center">
        <BrainCircuit className="w-12 h-12 text-slate-200 dark:text-slate-800 mb-4" />
        <h3 className="font-semibold text-slate-700 dark:text-slate-300 text-base mb-1.5">No Predictions Compiled</h3>
        <p className="text-xs text-slate-400 dark:text-slate-500 max-w-xs leading-relaxed">
          Draw any digit, letter, or word on the slate canvas and trigger evaluation. Results with probability distributions and attention heatmaps display here.
        </p>
      </div>
    );
  }

  // Pre-prepare charts data
  const chartData = prediction.top3.map(item => ({
    name: item.value,
    confidence: item.confidence
  }));

  const chartColors = ["#6366f1", "#818cf8", "#a5b4fc"];

  return (
    <div className="space-y-6" id="prediction-response-panel">
      
      {prediction.fallbackWarning && (
        <div className="bg-amber-50 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200 border border-amber-200/60 dark:border-amber-900/60 p-4.5 rounded-2xl text-xs flex gap-3 items-start animate-pulse shadow-sm" id="fallback-warning-banner">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-500 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold flex items-center gap-1.5 mb-1 text-amber-950 dark:text-amber-100">
              API Service Load Notice
            </div>
            <p className="text-amber-800 dark:text-amber-300 leading-relaxed font-medium">
              {prediction.fallbackWarning}
            </p>
          </div>
        </div>
      )}

      {/* Primary Result Card */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm transition-all hover:shadow-md relative overflow-hidden">
        
        {/* Glow behind letter for professional tech vibe */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-slate-100/40 dark:bg-indigo-900/10 rounded-bl-full pointer-events-none -z-0" />

        <div className="flex justify-between items-center mb-5 relative z-10">
          <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/45 px-2.5 py-1 rounded-full uppercase tracking-wider flex items-center gap-1.5">
            <BrainCircuit className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />
            Classified Output
          </span>
          <div className="flex gap-2">
            <button
              onClick={speakPrediction}
              className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-950 rounded-xl transition-all border border-slate-100 dark:border-slate-800 cursor-pointer"
              title="Voice Speech feedback"
              id="btn-voice-readout"
            >
              <Volume2 className="w-4 h-4" />
            </button>
            <button
              onClick={onClearPrediction}
              className="p-2 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-950 rounded-xl transition-all cursor-pointer"
              title="Clear item selection"
              id="btn-dismiss-prediction"
            >
              <RefreshCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Prediction visualization layout divided into grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 relative z-10">
          
          {/* Handwritten thumbnail with visual heatmap layers */}
          <div className="md:col-span-4 flex flex-col items-center">
            <div className="relative w-full max-w-[150px] aspect-square rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-slate-950 flex items-center justify-center">
              <img
                src={prediction.imageBase64}
                alt="Original drawn glyph sample"
                className="w-full h-full object-contain invert brightness-110"
                referrerPolicy="no-referrer"
              />

              {/* Explainable AI overlay representing coordinates mapped inside image */}
              {showAttentionOverlay && prediction.explainableAI?.heatmapZones?.map((zone, idx) => (
                <div
                  key={idx}
                  className="absolute rounded-full border border-orange-500/10 pointer-events-none opacity-85 transition-all animate-pulse"
                  style={{
                    left: `${zone.x}%`,
                    top: `${zone.y}%`,
                    width: `${zone.radius * 2}%`,
                    height: `${zone.radius * 2}%`,
                    transform: "translate(-50%, -50%)",
                    background: "radial-gradient(circle, rgba(249,115,22,0.35) 0%, rgba(249,115,22,0) 70%)"
                  }}
                  title={`Attention coordinates: (${zone.x}%, ${zone.y}%)`}
                />
              ))}
            </div>

            <button
              onClick={() => setShowAttentionOverlay(!showAttentionOverlay)}
              className="mt-3 text-[10.5px] font-sans font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 flex items-center gap-1 bg-slate-50 dark:bg-slate-950 py-1.5 px-3 rounded-full hover:bg-slate-105 dark:hover:bg-slate-800 cursor-pointer"
              id="btn-toggle-explainable-overlay"
            >
              <Eye className="w-3.5 h-3.5" />
              {showAttentionOverlay ? "Hide Attention Map" : "Show Attention Map"}
            </button>
          </div>

          {/* Core accuracy classification details */}
          <div className="md:col-span-8 flex flex-col justify-center">
            <span className="text-slate-400 dark:text-slate-500 text-xs font-medium">Primary Prediction</span>
            <div className="flex items-baseline gap-2 mb-2">
              <span className="text-5xl font-extrabold font-sans text-slate-900 dark:text-white tracking-tight" id="txt-primary-prediction">
                {prediction.predicted}
              </span>
              <span className="text-emerald-600 dark:text-emerald-450 bg-emerald-50 dark:bg-emerald-950/40 border border-transparent dark:border-emerald-900/30 text-xs font-bold px-2 py-0.5 rounded-md">
                {prediction.confidence}% confidence
              </span>
            </div>

            {/* Neural explanation description block */}
            <div className="bg-slate-50 dark:bg-slate-950 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 mt-2">
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block mb-1">
                Saliency / Neural Weights Activation
              </span>
              <p className="text-[11.5px] leading-relaxed text-slate-600 dark:text-slate-300">
                {prediction.explainableAI?.attentionDescription || "Primary edge weights aligned cleanly with highest candidate vector models."}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Top 3 Predictions Bar charts probability distribution */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
        <span className="text-xs font-semibold text-slate-400 dark:text-slate-550 tracking-wider uppercase mb-3 block">
          Softmax Candidate Distribution (Top-3)
        </span>
        <div className="h-28 w-full text-slate-800 dark:text-slate-300">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} layout="vertical" margin={{ left: -15, right: 10, top: 5, bottom: 5 }}>
              <XAxis type="number" domain={[0, 100]} hide />
              <YAxis dataKey="name" type="category" tickLine={false} axisLine={false} tick={{ fill: 'currentColor' }} style={{ fontSize: "12px", fontWeight: "600" }} />
              <Bar dataKey="confidence" radius={[0, 6, 6, 0]} barSize={12}>
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={chartColors[index % chartColors.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Database Feedback Learning Portal */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
        <span className="text-xs font-semibold text-slate-400 dark:text-slate-550 tracking-wider uppercase mb-3.5 block">
          Reinforcement Learning Feedback loop
        </span>
        
        {!feedbackMark ? (
          <div>
            <p className="text-xs text-slate-550 dark:text-slate-400 mb-3 leading-relaxed">
              Is this prediction accurate? Rating this drawing writes corrections directly back to the SQLite server databases to continuously retrain the network.
            </p>
            <div className="flex gap-2.5">
              <button
                onClick={() => handleFeedbackMarkSubmit(true)}
                className="flex-1 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 hover:bg-emerald-50/20 text-slate-700 dark:text-slate-300 py-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer select-none"
                id="btn-rate-correct"
              >
                <ThumbsUp className="w-3.5 h-3.5 text-emerald-500" />
                Correct
              </button>
              <button
                onClick={() => handleFeedbackMarkSubmit(false)}
                className="flex-1 border border-slate-200 dark:border-slate-800 hover:border-rose-500 hover:bg-rose-50/20 text-slate-700 dark:text-slate-300 py-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer select-none"
                id="btn-rate-incorrect"
              >
                <ThumbsDown className="w-3.5 h-3.5 text-rose-500" />
                Incorrect
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCommentSubmit} className="space-y-3">
            <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-950 px-3.5 py-4 rounded-xl border border-slate-100 dark:border-slate-805">
              {feedbackMark === 'correct' ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Flagged: Correct</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 text-rose-500" />
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Flagged: Incorrect</span>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setFeedbackMark(null);
                  setCommentSubmitted(false);
                }}
                className="text-[10px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 underline font-semibold ml-auto cursor-pointer"
                id="btn-feedback-reset"
              >
                Reset
              </button>
            </div>

            {!commentSubmitted ? (
              <div className="space-y-2.5">
                {feedbackMark === "incorrect" && (
                  <div>
                    <label htmlFor={labelInputId} className="text-[10px] font-bold text-slate-500 dark:text-slate-450 uppercase tracking-wide block mb-1">
                      Correct Classification Label *
                    </label>
                    <input
                      id={labelInputId}
                      type="text"
                      required
                      placeholder="e.g. 5, Q, hello"
                      value={correctLabel}
                      onChange={(e) => setCorrectLabel(e.target.value)}
                      className="w-full text-xs border border-slate-205 dark:border-slate-800 bg-transparent rounded-xl py-2.5 px-3 focus:outline-none focus:border-slate-800 dark:focus:border-indigo-500 text-slate-800 dark:text-slate-100"
                    />
                  </div>
                )}
                
                <div>
                  <label htmlFor={textInputId} className="text-[10px] font-bold text-slate-500 dark:text-slate-455 uppercase tracking-wide block mb-1">
                    Describe Error or Stroke Pattern (Optional)
                  </label>
                  <input
                    id={textInputId}
                    type="text"
                    placeholder="Describe specific curve features or why classifier misread..."
                    value={feedbackText}
                    onChange={(e) => setFeedbackText(e.target.value)}
                    className="w-full text-xs border border-slate-205 dark:border-slate-800 bg-transparent rounded-xl py-2.5 px-3 focus:outline-none focus:border-slate-800 dark:focus:border-indigo-500 text-slate-800 dark:text-slate-100"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 text-white text-xs font-semibold py-3 px-4 rounded-xl cursor-pointer"
                  id="btn-submit-feedback-comment"
                >
                  Submit Review Comments
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center font-medium py-2">
                Thank you! Feedback & correction dataset successfully stored.
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
