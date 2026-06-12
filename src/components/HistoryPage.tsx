// HistoryPage.tsx lists logs of previous drawings and runs a corrector widget interface with automated CSV exports.
import { useState } from "react";
import { 
  FileSpreadsheet, 
  Trash2, 
  Calendar, 
  HelpCircle, 
  CheckCircle, 
  XCircle, 
  Search,
  ThumbsUp,
  ThumbsDown,
  Info 
} from "lucide-react";
import { PredictionHistoryItem, FeedbackSubmission } from "../types";

interface HistoryPageProps {
  history: PredictionHistoryItem[];
  onRefreshHistory: () => void;
  onClearHistory: () => void;
  onFeedbackSubmit: (feedback: FeedbackSubmission) => void;
}

export default function HistoryPage({ history, onRefreshHistory, onClearHistory, onFeedbackSubmit }: HistoryPageProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [correctingItemId, setCorrectingItemId] = useState<number | null>(null);
  
  // Correction subform states
  const [correctLabel, setCorrectLabel] = useState("");
  const [commentText, setCommentText] = useState("");

  const handleTriggerCorrection = (item: PredictionHistoryItem) => {
    setCorrectingItemId(item.id);
    setCorrectLabel(item.predicted);
    setCommentText("");
  };

  const handleSaveCorrection = async (id: number, isCorrect: boolean) => {
    onFeedbackSubmit({
      predictionId: id,
      isCorrect,
      correctLabel: correctLabel || "N/A",
      feedbackText: commentText || "Manual correction entry from historical tables catalog."
    });
    setCorrectingItemId(null);
    // Silent slight delay for db writes before refresh
    setTimeout(() => {
      onRefreshHistory();
    }, 400);
  };

  // Filters calculation
  const filteredHistory = history.filter((item) => {
    const matchesSearch = item.predicted.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          (item.feedbackLabel?.toLowerCase() || "").includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === "all" || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-6" id="history-logs-page">
      
      {/* Title block with CSV button */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-150 dark:border-slate-800 pb-5 gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Calendar className="w-5 h-5 text-slate-800 dark:text-slate-300" />
            Prediction Journals
          </h2>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">Audit complete drawing classifier logs recorded in SQLite</p>
        </div>

        <div className="flex gap-2">
          <a
            href="/api/export-history"
            download="handwriting_predictions_report.csv"
            className="bg-slate-55 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 py-2.5 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer select-none"
            id="btn-export-csv"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-450" />
            Download CSV Report
          </a>
          <button
            onClick={onClearHistory}
            className="bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/40 text-rose-700 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 py-2.5 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer select-none"
            id="btn-clear-history-db"
          >
            <Trash2 className="w-4 h-4" />
            Wipe DB Logs
          </button>
        </div>
      </div>

      {/* Search and Filters toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-slate-55 dark:bg-slate-950 p-4 rounded-2xl border border-slate-150 dark:border-slate-800">
        <div className="sm:col-span-8 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            placeholder="Search characters, words, corrections..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-xl py-2.5 pl-10 pr-4 focus:outline-none focus:border-slate-800 dark:focus:border-indigo-500"
          />
        </div>

        <div className="sm:col-span-4">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full text-xs border border-slate-201 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-xl py-2.5 px-3.5 focus:outline-none focus:border-slate-800 dark:focus:border-indigo-500"
          >
            <option value="all">All handwriting groups</option>
            <option value="digit">Digits only</option>
            <option value="uppercase">Uppercase letters</option>
            <option value="lowercase">Lowercase letters</option>
            <option value="word">Short words</option>
          </select>
        </div>
      </div>

      {/* Main logs display list */}
      <div className="space-y-4">
        {filteredHistory.length === 0 ? (
          <div className="text-center py-12 bg-slate-50/50 dark:bg-slate-955/20 rounded-2xl border border-dashed border-slate-150 dark:border-slate-800">
            <span className="text-xs text-slate-400 dark:text-slate-500">No predictions logged matching the filters.</span>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-805">
            {filteredHistory.map((item) => (
              <div key={item.id} className="py-4.5 flex flex-col md:flex-row md:items-center justify-between gap-4 first:pt-0">
                
                {/* Left: Drawn thumbnail Image and confidence scores */}
                <div className="flex items-center gap-4.5">
                  <div className="w-13 h-13 rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden bg-slate-950 flex items-center justify-center p-1 flex-shrink-0">
                    <img
                      src={item.imageBase64}
                      alt="Handwritten history item thumbnail"
                      className="w-full h-full object-contain invert"
                      referrerPolicy="no-referrer"
                    />
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight" id={`hist-item-${item.id}-predicted`}>
                        {item.predicted}
                      </span>
                      <span className="text-[10px] bg-slate-100 dark:bg-slate-950 text-slate-500 dark:text-slate-400 font-mono py-0.5 px-2 rounded-full uppercase tracking-wider">
                        {item.category}
                      </span>
                      <span className="text-[10.5px] text-slate-400 dark:text-slate-500 font-medium">
                        {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        Confidence: <span className="text-slate-800 dark:text-slate-200 font-semibold">{item.confidence}%</span>
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">•</span>
                      
                      {/* Evaluation / feedback status indicators */}
                      {item.feedbackStatus === "correct" ? (
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/30 border border-transparent dark:border-emerald-900/30 rounded-full py-0.5 px-2 inline-flex items-center gap-1">
                          <CheckCircle className="w-3 h-3" /> Correct
                        </span>
                      ) : item.feedbackStatus === "incorrect" ? (
                        <span className="text-[10px] text-rose-600 dark:text-rose-400 font-bold bg-rose-50 dark:bg-rose-950/30 border border-transparent dark:border-rose-900/30 rounded-full py-0.5 px-2 inline-flex items-center gap-1">
                          <XCircle className="w-3 h-3" /> Correction: '{item.feedbackLabel}'
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold bg-slate-100 dark:bg-slate-950 rounded-full py-0.5 px-2">
                          Pending validation
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Manual correction portal trigger */}
                <div className="flex items-center gap-2.5">
                  {correctingItemId !== item.id ? (
                    item.feedbackStatus === "pending" && (
                      <button
                        onClick={() => handleTriggerCorrection(item)}
                        className="bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-350 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-800 font-semibold text-xs py-2 px-3.5 rounded-xl cursor-pointer select-none"
                        id={`btn-correct-item-${item.id}`}
                      >
                        Correct Label
                      </button>
                    )
                  ) : (
                    <div className="bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full md:w-auto">
                      <input
                        type="text"
                        placeholder="Right character"
                        value={correctLabel}
                        onChange={(e) => setCorrectLabel(e.target.value)}
                        className="text-xs border border-slate-300 dark:border-slate-800 rounded-lg py-1 px-2.5 focus:outline-none focus:border-slate-800 dark:focus:border-indigo-500 w-28 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-108"
                      />
                      <input
                        type="text"
                        placeholder="Short comment"
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        className="text-xs border border-slate-300 dark:border-slate-800 rounded-lg py-1 px-2.5 focus:outline-none focus:border-slate-800 dark:focus:border-indigo-500 w-36 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-108"
                      />
                      <div className="flex gap-1.5 self-end">
                        <button
                          onClick={() => handleSaveCorrection(item.id, true)}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white p-1.5 rounded-lg cursor-pointer"
                          title="Mark Correct"
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleSaveCorrection(item.id, false)}
                          className="bg-rose-600 hover:bg-rose-700 text-white p-1.5 rounded-lg cursor-pointer"
                          title="Mark Incorrect & Save correction"
                        >
                          <ThumbsDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setCorrectingItemId(null)}
                          className="text-[10px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 underline font-semibold ml-1.5 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>

              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
}
