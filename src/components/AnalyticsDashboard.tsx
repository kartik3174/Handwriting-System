// AnalyticsDashboard.tsx creates Plotly-style statistical modules regarding user classification accuracy rates, volume trends, and neural class distribution layers.
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  AreaChart,
  Area
} from "recharts";
import { 
  AreaChart as AreaIcon, 
  Award, 
  Percent, 
  Flame, 
  PieChart as PieIcon, 
  Database,
  CalendarDays
} from "lucide-react";
import { AnalyticsStats } from "../types";

const COLORS = ["#0c4a6e", "#0369a1", "#0284c7", "#38bdf8", "#7dd3fc", "#e0f2fe", "#f0f9ff", "#0284c7"];

interface AnalyticsDashboardProps {
  stats: AnalyticsStats | null;
}

export default function AnalyticsDashboard({ stats }: AnalyticsDashboardProps) {

  if (!stats) {
    return (
      <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col items-center justify-center min-h-[300px]">
        <span className="text-xs text-slate-400 dark:text-slate-550 font-mono">Aggregating historical analytical parameters...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6" id="analytics-overview-dashboard">
      
      {/* 4 Bento Cards - Metrics Totals */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Metric 1 */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm flex items-center gap-4 hover:shadow-md transition-all">
          <div className="w-12 h-12 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-800 flex items-center justify-center">
            <Database className="w-5 h-5 text-slate-800 dark:text-slate-300" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase block tracking-wider">Predictions Logged</span>
            <span className="text-2xl font-bold text-slate-900 dark:text-white font-sans tracking-tight" id="lbl-total-predictions">
              {stats.totalPredictions.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Metric 2 */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm flex items-center gap-4 hover:shadow-md transition-all">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 flex items-center justify-center">
            <Award className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase block tracking-wider">Evaluation Rate</span>
            <span className="text-2xl font-bold text-slate-900 dark:text-white font-sans tracking-tight" id="lbl-eval-rate">
              {stats.accuracyRate}%
            </span>
          </div>
        </div>

        {/* Metric 3 */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm flex items-center gap-4 hover:shadow-md transition-all">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 flex items-center justify-center">
            <Percent className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase block tracking-wider">Average Softmax</span>
            <span className="text-2xl font-bold text-slate-900 dark:text-white font-sans tracking-tight">
              {stats.averageConfidence}%
            </span>
          </div>
        </div>

        {/* Metric 4 */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm flex items-center gap-4 hover:shadow-md transition-all">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/40 flex items-center justify-center">
            <Flame className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase block tracking-wider">Peak Element Class</span>
            <span className="text-2xl font-bold text-slate-900 dark:text-white font-sans tracking-tight">
              {stats.mostPredictedChar}
            </span>
          </div>
        </div>
      </div>

      {/* Main Charts area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Trend Volume Area Chart */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
          <div className="flex justify-between items-center mb-5">
            <div>
              <h3 className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2 text-sm">
                <AreaIcon className="w-4 h-4 text-emerald-500 animate-pulse" />
                Durable Training Volume Trend
              </h3>
              <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">Daily inference counts matched inside SQLite data stores</p>
            </div>
            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 rounded-full border border-slate-150 dark:border-slate-800 inline-flex items-center gap-1">
              <CalendarDays className="w-3 h-3" />
              14 Days Buffer
            </div>
          </div>

          <div className="h-64 w-full text-slate-500 dark:text-slate-400">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.trendData} margin={{ left: -15, right: 10, top: 10, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorPred" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284c7" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#0284c7" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" className="opacity-10 dark:opacity-5" />
                <XAxis dataKey="date" tick={{ fill: 'currentColor' }} style={{ fontSize: "10.5px" }} />
                <YAxis tick={{ fill: 'currentColor' }} style={{ fontSize: "10.5px" }} />
                <Tooltip contentStyle={{ backgroundColor: 'var(--color-bg-popover, #0f172a)', border: '1px solid var(--color-border, #1e293b)' }} />
                <Area type="monotone" dataKey="predictions" stroke="#0284c7" strokeWidth={2} fillOpacity={1} fill="url(#colorPred)" name="Inferences run" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Prediction Classes Distribution Pie Chart */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2 text-sm mb-1">
              <PieIcon className="w-4 h-4 text-sky-500" />
              Top Predicted Classes
            </h3>
            <p className="text-[10px] text-slate-400 dark:text-slate-550 font-medium mb-4">Neural model element splits cataloged</p>
          </div>

          {stats.distributionData.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-center text-slate-400 dark:text-slate-500 text-xs italic">
              No distributions logged yet.
            </div>
          ) : (
            <div className="h-44 w-full flex items-center justify-center relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.distributionData}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={65}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {stats.distributionData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              {/* Center labels */}
              <div className="absolute text-center">
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block">Primary</span>
                <span className="text-xl font-bold text-slate-800 dark:text-white">{stats.mostPredictedChar}</span>
              </div>
            </div>
          )}

          {/* Simple Legend lists */}
          <div className="grid grid-cols-4 gap-1.5 text-center mt-3 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            {stats.distributionData.slice(0, 4).map((entry, idx) => (
              <div key={idx} className="bg-slate-50 dark:bg-slate-950/60 py-1 px-1.5 rounded border border-slate-150 dark:border-slate-800 truncate">
                <span className="inline-block w-1.5 h-1.5 rounded-full mr-1" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                {entry.name}: {entry.value}
              </div>
            ))}
          </div>

        </div>
      </div>
    </div>
  );
}
