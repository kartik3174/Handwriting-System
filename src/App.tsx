import { useState, useEffect } from "react";
import { 
  Layers, 
  BarChart4, 
  History, 
  UserSquare2, 
  Sparkles, 
  HelpCircle,
  TrendingUp,
  Brain,
  Workflow,
  CheckCircle,
  Database,
  Sun,
  Moon
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

import CanvasPanel from "./components/CanvasPanel";
import PredictionDashboard from "./components/PredictionDashboard";
import AnalyticsDashboard from "./components/AnalyticsDashboard";
import HistoryPage from "./components/HistoryPage";
import AdminPortal from "./components/AdminPortal";

import { 
  PredictionHistoryItem, 
  PredictionResponse, 
  FeedbackSubmission, 
  AnalyticsStats, 
  ModelVersion 
} from "./types";

export default function App() {
  const [activeTab, setActiveTab] = useState<'workspace' | 'analytics' | 'history' | 'admin'>('workspace');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem("app_theme");
    return (saved === "dark" || saved === "light") ? saved : "light";
  });

  useEffect(() => {
    localStorage.setItem("app_theme", theme);
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((t) => (t === "light" ? "dark" : "light"));
  };
  
  // Pipeline predictions core state
  const [prediction, setPrediction] = useState<PredictionResponse | null>(null);
  const [isClassifying, setIsClassifying] = useState(false);
  
  // Historical backend state datasets
  const [history, setHistory] = useState<PredictionHistoryItem[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsStats | null>(null);
  const [modelVersions, setModelVersions] = useState<ModelVersion[]>([]);

  // Simple feedback notification system state
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);

  useEffect(() => {
    fetchHistory();
    fetchAnalytics();
    fetchModelVersions();
  }, []);

  const triggerToast = (message: string, type: 'success' | 'info' | 'error' = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // API Client calls
  const fetchHistory = async () => {
    try {
      const res = await fetch("/api/history");
      if (res.ok) {
        const data = await res.json();
        setHistory(data);
      }
    } catch (e) {
      console.error("Failed fetching journals history database:", e);
    }
  };

  const fetchAnalytics = async () => {
    try {
      const res = await fetch("/api/analytics");
      if (res.ok) {
        const data = await res.json();
        setAnalytics(data);
      }
    } catch (e) {
      console.error("Failed fetching analysis statistics:", e);
    }
  };

  const fetchModelVersions = async () => {
    try {
      const res = await fetch("/api/admin/model-versions");
      if (res.ok) {
        const data = await res.json();
        setModelVersions(data);
      }
    } catch (e) {
      console.error("Failed fetching model weights catalouge:", e);
    }
  };

  const handlePredict = async (imageBase64: string, category: 'digit' | 'uppercase' | 'lowercase' | 'word') => {
    setIsClassifying(true);
    setPrediction(null);
    try {
      const res = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64, category })
      });

      if (res.ok) {
        const data = await res.json();
        setPrediction(data);
        if (data.fallbackWarning) {
          triggerToast("Activated high-demand recognition fallback fallback", "info");
        } else {
          triggerToast("Convolutional filters matched characters successfully!", "success");
        }
        // Update history catalogs quietly
        fetchHistory();
        fetchAnalytics();
      } else {
        const errorData = await res.json();
        triggerToast(errorData.error || "Prediction failed.", "error");
      }
    } catch (e: any) {
      triggerToast(e.message || "Endpoint error.", "error");
    } finally {
      setIsClassifying(false);
    }
  };

  const handleFeedbackSubmit = async (submission: FeedbackSubmission) => {
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(submission)
      });

      if (res.ok) {
        triggerToast("Accuracy score registered to SQLite learning engine!", "success");
        fetchHistory();
        fetchAnalytics();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleActivateModelVersion = async (id: number) => {
    try {
      const res = await fetch(`/api/admin/model-versions/${id}/activate`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        triggerToast(data.message, "success");
        fetchModelVersions();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleClearHistory = async () => {
    if (!confirm("Are you absolutely sure you want to clear historical logs? This completely structures SQLite databases back to zero!")) return;
    try {
      const res = await fetch("/api/history", { method: "DELETE" });
      if (res.ok) {
        triggerToast("History tables purged successfully.", "info");
        setPrediction(null);
        fetchHistory();
        fetchAnalytics();
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className={`min-h-screen transition-all duration-300 ${theme === 'dark' ? 'dark bg-slate-950 text-slate-100' : 'bg-slate-50/70 text-slate-800'} font-sans antialiased flex flex-col justify-between`} id="applet-viewport-root">
      
      {/* Header bar */}
      <header className="bg-slate-950 text-white shadow-xl py-4.5 px-6 sticky top-0 z-30 border-b border-transparent dark:border-slate-800" id="header-widget">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
          
          {/* Logo Name */}
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-tr from-indigo-500 to-sky-400 p-2.5 rounded-2xl shadow-md flex items-center justify-center">
              <Brain className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-extrabold text-base tracking-tight block">Smart AI Handwriting System</span>
              <span className="text-[10px] text-indigo-200 uppercase font-mono tracking-widest font-semibold flex items-center gap-1">
                <Workflow className="w-3 h-3 text-indigo-300" /> Conv2D Neural Engine v1.2
              </span>
            </div>
          </div>

          {/* Navigation controller tabs and theme toggler */}
          <div className="flex items-center gap-3">
            <nav className="flex gap-1.5 bg-slate-900/60 p-1 rounded-2xl border border-slate-800">
              <button
                onClick={() => setActiveTab('workspace')}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer outline-none transition-all ${
                  activeTab === 'workspace' ? "bg-white text-slate-900 shadow" : "text-slate-300 hover:text-white"
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Draw Slate
              </button>
              <button
                onClick={() => {
                  setActiveTab('analytics');
                  fetchAnalytics();
                }}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer outline-none transition-all ${
                  activeTab === 'analytics' ? "bg-white text-slate-900 shadow" : "text-slate-350 hover:text-white"
                }`}
              >
                <BarChart4 className="w-3.5 h-3.5" />
                Realtime Stats
              </button>
              <button
                onClick={() => {
                  setActiveTab('history');
                  fetchHistory();
                }}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer outline-none transition-all ${
                  activeTab === 'history' ? "bg-white text-slate-900 shadow" : "text-slate-350 hover:text-white"
                }`}
              >
                <History className="w-3.5 h-3.5" />
                Journals Log
              </button>
              <button
                onClick={() => {
                  setActiveTab('admin');
                  fetchModelVersions();
                }}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer outline-none transition-all ${
                  activeTab === 'admin' ? "bg-white text-slate-900 shadow" : "text-slate-350 hover:text-white"
                }`}
              >
                <UserSquare2 className="w-3.5 h-3.5" />
                Model Admin
              </button>
            </nav>

            {/* Premium Theme Switcher toggle component */}
            <button
              onClick={toggleTheme}
              className="bg-slate-900/60 hover:bg-slate-900 border border-slate-800 p-2.5 rounded-2xl text-slate-300 hover:text-white cursor-pointer select-none transition-all flex items-center justify-center outline-none shadow-md hover:scale-105 active:scale-95"
              title={theme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode"}
              id="theme-switcher-btn"
            >
              {theme === "light" ? (
                <Moon className="w-4 h-4 text-emerald-400" />
              ) : (
                <Sun className="w-4 h-4 text-yellow-300 animate-[spin_5s_linear_infinite]" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Container workspace */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-grow w-full">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === 'workspace' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
                {/* Left hand Slate Canvas space */}
                <div className="xl:col-span-7">
                  <CanvasPanel onPredict={handlePredict} isLoading={isClassifying} />
                </div>

                {/* Right hand Realtime predictions feedback dashboards */}
                <div className="xl:col-span-5">
                  <PredictionDashboard 
                    prediction={prediction} 
                    onFeedbackSubmit={handleFeedbackSubmit} 
                    isLoading={isClassifying}
                    onClearPrediction={() => setPrediction(null)}
                  />
                </div>
              </div>
            )}

            {activeTab === 'analytics' && (
              <AnalyticsDashboard stats={analytics} />
            )}

            {activeTab === 'history' && (
              <HistoryPage 
                history={history} 
                onRefreshHistory={fetchHistory} 
                onClearHistory={handleClearHistory}
                onFeedbackSubmit={handleFeedbackSubmit}
              />
            )}

            {activeTab === 'admin' && (
              <AdminPortal 
                modelVersions={modelVersions} 
                onActivateVersion={handleActivateModelVersion}
                onRefreshVersions={fetchModelVersions}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Aesthetic human readable Footer info block */}
      <footer className="border-t border-slate-200/85 dark:border-slate-800/80 py-5 text-center text-xs text-slate-400 mt-8" id="footer-widget">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row justify-between items-center gap-3">
          <span className="font-medium text-[11px] text-slate-400 dark:text-slate-500">
            Powered by Google AI Studio Gemini Flash • Active Edge Checkpoint CNN Model
          </span>
          <span className="font-mono text-[10px] text-slate-500 dark:text-slate-450 flex items-center gap-1 bg-slate-100 dark:bg-slate-900/60 py-1 px-2.5 rounded-full uppercase border border-transparent dark:border-slate-800">
            <Database className="w-3 h-3 text-slate-400 dark:text-slate-500" /> Persistent Storage Live
          </span>
        </div>
      </footer>

      {/* Floating System Alerts Notifications Toasts */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className={`fixed bottom-6 right-6 px-4 py-3 rounded-2xl shadow-xl z-50 text-xs font-semibold flex items-center gap-2 border ${
              toast.type === "success" 
                ? "bg-emerald-55 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border-emerald-100 dark:border-emerald-900/60" 
                : toast.type === "error" 
                ? "bg-rose-50 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border-rose-100 dark:border-rose-900/60" 
                : "bg-indigo-50 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300 border-indigo-100 dark:border-indigo-900/60"
            }`}
          >
            <CheckCircle className={`w-4 h-4 ${toast.type === "success" ? "text-emerald-500" : toast.type === "error" ? "text-rose-500" : "text-indigo-500"}`} />
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
