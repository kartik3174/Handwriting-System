// AdminPortal.tsx manages model versions, retraining logs, early stopping counters, custom training vaults, and accuracy metrics.
import { useState, useEffect } from "react";
import { 
  Cpu, 
  Trash2, 
  Activity, 
  Terminal, 
  Sliders, 
  RotateCw, 
  AlertTriangle,
  Award,
  CheckCircle2,
  Database
} from "lucide-react";
import { ModelVersion, TrainingSample } from "../types";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

interface AdminPortalProps {
  modelVersions: ModelVersion[];
  onActivateVersion: (id: number) => void;
  onRefreshVersions: () => void;
}

export default function AdminPortal({ modelVersions, onActivateVersion, onRefreshVersions }: AdminPortalProps) {
  const [samples, setSamples] = useState<TrainingSample[]>([]);
  const [isTraining, setIsTraining] = useState(false);
  const [trainingLogs, setTrainingLogs] = useState<string[]>([]);
  const [trainingProgress, setTrainingProgress] = useState(0);
  const [activeTab, setActiveTab] = useState<'versions' | 'samples' | 'retrain'>('versions');

  // Retrain status state from API polling
  const [lossData, setLossData] = useState<{ epoch: number; loss: number; valLoss: number; acc: number; valAcc: number }[]>([]);

  useEffect(() => {
    fetchSamples();
    checkTrainingStatus();
  }, []);

  // Poll status during training
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isTraining) {
      interval = setInterval(() => {
        checkTrainingStatus();
      }, 1500);
    }
    return () => clearInterval(interval);
  }, [isTraining]);

  const fetchSamples = async () => {
    try {
      const res = await fetch("/api/admin/samples");
      if (res.ok) {
        const data = await res.json();
        setSamples(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const deleteSample = async (id: number) => {
    try {
      const res = await fetch(`/api/admin/samples/${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchSamples();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const checkTrainingStatus = async () => {
    try {
      const res = await fetch("/api/admin/retrain/status");
      if (res.ok) {
        const data = await res.json();
        setIsTraining(data.isTraining);
        setTrainingProgress(data.progress);
        setTrainingLogs(data.logs);

        if (data.isTraining) {
          // Sync epochs logic
          const lossValues = data.loss || [];
          const valLossValues = data.valLoss || [];
          const accs = data.accuracy || [];
          const valAccs = data.valAccuracy || [];

          const chartSet = lossValues.map((l: number, idx: number) => ({
            epoch: idx + 1,
            loss: l,
            valLoss: valLossValues[idx] || l,
            acc: accs[idx] || 0,
            valAcc: valAccs[idx] || 0
          }));
          setLossData(chartSet);
        } else if (data.progress === 100) {
          onRefreshVersions();
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const startRetrain = async () => {
    try {
      setLossData([]);
      const res = await fetch("/api/admin/retrain", { method: "POST" });
      if (res.ok) {
        setIsTraining(true);
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-6" id="admin-management-portal">
      
      {/* Title & Tabs Controller */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-150 pb-5 gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Cpu className="w-5 h-5 text-slate-800" />
            Model Admin Control
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">Retrain EMNIST tensors and audit neural weights</p>
        </div>

        <div className="flex bg-slate-50 p-1 rounded-xl border border-slate-200/50 gap-1">
          <button
            onClick={() => setActiveTab('versions')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${activeTab === 'versions' ? 'bg-white shadow text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
          >
            Versions
          </button>
          <button
            onClick={() => setActiveTab('samples')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${activeTab === 'samples' ? 'bg-white shadow text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
          >
            Custom Mistake Vault ({samples.length})
          </button>
          <button
            onClick={() => setActiveTab('retrain')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${activeTab === 'retrain' ? 'bg-white shadow text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
          >
            Model Retraining
          </button>
        </div>
      </div>

      {/* RENDER ACTIVE TAB */}

      {/* 1. MODEL VERSIONS LIST TAB */}
      {activeTab === 'versions' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center mb-1">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest">Model Weights Catalog</span>
            <button
              onClick={onRefreshVersions}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              title="Refresh Catalog list"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50/50 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                <tr>
                  <th className="py-3 px-4">Classifier Engine</th>
                  <th className="py-3 px-4">Version</th>
                  <th className="py-3 px-4">Classification Acc</th>
                  <th className="py-3 px-4">Dataset Elements</th>
                  <th className="py-3 px-4">Deploy Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {modelVersions.map((ver) => (
                  <tr key={ver.id} className="hover:bg-slate-50/50 transition-all">
                    <td className="py-3 px-4 font-semibold text-slate-800 flex items-center gap-2">
                      <Cpu className="w-3.5 h-3.5 text-slate-500" />
                      {ver.name}
                    </td>
                    <td className="py-3 px-4 font-mono font-medium text-slate-500">{ver.version}</td>
                    <td className="py-3 px-4 text-emerald-600 font-bold">{ver.accuracy}%</td>
                    <td className="py-3 px-4 text-slate-500">{ver.trainedRecords.toLocaleString()} images</td>
                    <td className="py-3 px-4">
                      {ver.status === "active" ? (
                        <span className="bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          ACTIVE PRODUCTION
                        </span>
                      ) : ver.status === "training" ? (
                        <span className="bg-indigo-50 text-indigo-700 border border-indigo-200/80 text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1 animate-pulse">
                          <Activity className="w-3 h-3 animate-spin" />
                          ONLINE RETRAINING
                        </span>
                      ) : (
                        <span className="bg-slate-100 text-slate-500 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                          RETIRED
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {ver.status === "retired" ? (
                        <button
                          onClick={() => onActivateVersion(ver.id)}
                          className="bg-slate-900 text-white font-medium py-1 px-2.5 rounded-lg text-[10px] hover:bg-slate-800 cursor-pointer"
                        >
                          Mount Endpoint
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-450 font-medium italic">Active Deployment</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. CUSTOM SAMPLES TAB (User Corrections Vault) */}
      {activeTab === 'samples' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 bg-indigo-50/50 p-4 rounded-2xl border border-indigo-100 text-slate-700 mb-2">
            <Database className="w-5 h-5 text-indigo-600" />
            <div className="text-xs">
              <span className="font-bold text-slate-800 block">Neural Correctional Vault</span>
              All incorrect predictions flagged as mistakes are automatically isolated inside this SQLite table. Admin pipelines compile these edge-case drawings during standard CNN epoch iterations.
            </div>
          </div>

          {samples.length === 0 ? (
            <div className="text-center py-10 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
              <span className="text-xs text-slate-400 font-medium">Mistake correctional database currently empty.</span>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3.5">
              {samples.map((item) => (
                <div key={item.id} className="bg-slate-50/40 p-3 rounded-2xl border border-slate-150 relative group">
                  <div className="w-full aspect-square rounded-xl overflow-hidden bg-slate-950 border border-slate-200 flex items-center justify-center p-2 mb-2">
                    <img
                      src={item.imageBase64}
                      alt="Drawn mistake bounding box"
                      className="w-full h-full object-contain invert brightness-110"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <div>
                      <span className="text-[9px] font-bold text-slate-400 block tracking-wider uppercase">Correction</span>
                      <span className="text-xs font-bold text-slate-800">{item.label}</span>
                    </div>
                    <button
                      onClick={() => deleteSample(item.id)}
                      className="p-1.5 text-slate-400 opacity-60 hover:opacity-100 hover:text-rose-600 rounded-lg hover:bg-slate-100"
                      title="Erase sample from DB table"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. MODEL RETRAINING PIPELINE TAB */}
      {activeTab === 'retrain' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* Left side actions and early stopping graphs */}
            <div className="md:col-span-4 bg-slate-50/40 p-5 rounded-2xl border border-slate-150 flex flex-col justify-between">
              <div>
                <h4 className="text-sm font-semibold text-slate-800 mb-2 flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-indigo-500" />
                  Execution Panel
                </h4>
                <p className="text-xs text-slate-500 leading-relaxed mb-4">
                  Triggering the retraining system pulls collected drawings from SQLite, executes early-stopping validation limits, and registers updated weights to EMNIST.
                </p>
                
                <div className="space-y-2 text-xs border-t border-slate-150 pt-4">
                  <div className="flex justify-between py-1 border-b border-slate-150 pb-2">
                    <span className="text-slate-500">Augmentation Rate:</span>
                    <span className="font-semibold font-mono">Elastic shear x1.2</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-150 pb-2">
                    <span className="text-slate-500">Total epochs queue:</span>
                    <span className="font-semibold font-mono">10 epochs</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-150 pb-2">
                    <span className="text-slate-500">Learning Rate:</span>
                    <span className="font-semibold font-mono">0.001 (Adam)</span>
                  </div>
                </div>
              </div>

              <div className="mt-5">
                <button
                  onClick={startRetrain}
                  disabled={isTraining}
                  className="w-full bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-medium py-3 px-4 rounded-xl text-xs cursor-pointer flex items-center justify-center gap-2 outline-none"
                  id="btn-trigger-retrain"
                >
                  {isTraining ? (
                    <>
                      <RotateCw className="w-3.5 h-3.5 animate-spin" />
                      Weighting Epochs ({trainingProgress}%)
                    </>
                  ) : (
                    <>
                      <RotateCw className="w-3.5 h-3.5" />
                      Begin CNN Training Loop
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Middle and Right: Metrics Graph and Logs terminal */}
            <div className="md:col-span-8 space-y-4">
              
              {/* If training is in progress, render charts */}
              {lossData.length > 0 ? (
                <div className="bg-white p-4 rounded-2xl border border-slate-150">
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest block mb-3.5">
                    Live Evaluation Metrics: Val Loss & Accuracy
                  </span>
                  
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={lossData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="epoch" style={{ fontSize: "10px" }} />
                        <YAxis yAxisId="left" style={{ fontSize: "10px" }} />
                        <YAxis yAxisId="right" orientation="right" style={{ fontSize: "10px" }} />
                        <Tooltip />
                        <Line yAxisId="left" type="monotone" dataKey="valLoss" stroke="#e11d48" strokeWidth={2} name="Val Loss" activeDot={{ r: 4 }} />
                        <Line yAxisId="right" type="monotone" dataKey="valAcc" stroke="#059669" strokeWidth={2} name="Val Accuracy %" activeDot={{ r: 4 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ) : (
                <div className="bg-slate-950 p-4 rounded-2xl text-slate-300 font-mono text-[10.5px] h-44 flex items-center justify-center text-center">
                  <div>
                    <Activity className="w-6 h-6 text-slate-700 mx-auto mb-2 animate-pulse" />
                    <span className="text-slate-500">Run training cycle to stream active Epoch telemetry curves.</span>
                  </div>
                </div>
              )}

              {/* Logs Stream (Terminal Style) */}
              <div className="bg-slate-900 rounded-2xl p-4 border border-slate-800">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 block flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-indigo-400" />
                  Weights Training Logs Telemetry
                </span>
                
                <div className="bg-black/40 rounded-xl p-3 h-28 font-mono text-[10px] overflow-y-auto text-emerald-400/90 space-y-1 scroll-smooth">
                  {trainingLogs.length === 0 ? (
                    <span className="text-slate-500 italic">Logs are offline...</span>
                  ) : (
                    trainingLogs.map((log, idx) => (
                      <div key={idx} className="leading-relaxed">
                        <span className="text-slate-500 select-none mr-2">{`>`}</span>
                        {log}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
