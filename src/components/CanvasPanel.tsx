// CanvasPanel.tsx allows drawing with adjustable properties, touch/mouse feedback, file uploads, cell segmentation steps, and webcam OCR captures.
import React, { useRef, useState, useEffect, useId } from "react";
import { 
  Palette, 
  Trash2, 
  Undo, 
  Download, 
  Upload, 
  Camera, 
  HelpCircle,
  Scissors,
  CheckCircle,
  Sparkles,
  Sliders
} from "lucide-react";
import { motion } from "motion/react";

interface CanvasPanelProps {
  onPredict: (imageBase64: string, category: 'digit' | 'uppercase' | 'lowercase' | 'word') => void;
  isLoading: boolean;
}

export default function CanvasPanel({ onPredict, isLoading }: CanvasPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawing = useRef(false);
  const drawHistory = useRef<string[]>([]);
  
  const [penColor, setPenColor] = useState("#000000");
  const [penThickness, setPenThickness] = useState(12);
  const [category, setCategory] = useState<'digit' | 'uppercase' | 'lowercase' | 'word'>('digit');
  
  // Custom interactive visual processing step state variables
  const [showPipeline, setShowPipeline] = useState(true);
  const [thresholdVal, setThresholdVal] = useState(128);
  const [dilationCycles, setDilationCycles] = useState(1);
  
  // OCR Camera captures
  const [useCam, setUseCam] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement>(null);

  // Auto-resize / clear canvas initialization
  useEffect(() => {
    initializeCanvas();
  }, []);

  const initializeCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Set fixed internally mapped canvas size for predictable base64 inputs
    canvas.width = 400;
    canvas.height = 400;

    // Fill with pristine white background
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const savedDrawing = localStorage.getItem("handwriting_canvas_autosave");
    if (savedDrawing) {
      const img = new Image();
      img.src = savedDrawing;
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        // Only write to memory history without re-triggering localStorage loop
        if (drawHistory.current.length > 25) {
          drawHistory.current.shift();
        }
        drawHistory.current.push(savedDrawing);
      };
    } else {
      // Save pristine state as baseline history
      saveHistory(canvas.toDataURL());
    }
  };

  const saveHistory = (url: string) => {
    if (drawHistory.current.length > 25) {
      drawHistory.current.shift();
    }
    drawHistory.current.push(url);
    try {
      localStorage.setItem("handwriting_canvas_autosave", url);
    } catch (e) {
      console.warn("Unable to save canvas content to localStorage:", e);
    }
  };

  // Drawing event handlers
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    startDrawing(e.nativeEvent.offsetX, e.nativeEvent.offsetY);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    draw(e.nativeEvent.offsetX, e.nativeEvent.offsetY);
  };

  const handleMouseUpOrLeave = () => {
    stopDrawing();
  };

  // Touch handlers for responsive tablets & mobile phones
  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    const x = ((touch.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((touch.clientY - rect.top) / rect.height) * canvas.height;
    startDrawing(x, y);
    e.preventDefault();
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    const x = ((touch.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((touch.clientY - rect.top) / rect.height) * canvas.height;
    draw(x, y);
    e.preventDefault();
  };

  const handleTouchEnd = () => {
    stopDrawing();
  };

  const startDrawing = (x: number, y: number) => {
    isDrawing.current = true;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = penColor;
    ctx.lineWidth = penThickness;
  };

  const draw = (x: number, y: number) => {
    if (!isDrawing.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (isDrawing.current) {
      isDrawing.current = false;
      const canvas = canvasRef.current;
      if (canvas) {
        saveHistory(canvas.toDataURL());
      }
    }
  };

  // Undo facility
  const handleUndo = () => {
    if (drawHistory.current.length <= 1) return;
    drawHistory.current.pop(); // Remove recent
    const previousState = drawHistory.current[drawHistory.current.length - 1];
    
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.src = previousState;
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      try {
        localStorage.setItem("handwriting_canvas_autosave", previousState);
      } catch (e) {
        console.warn("Unable to save canvas content to localStorage:", e);
      }
    };
  };

  // Clear facility
  const handleClear = () => {
    try {
      localStorage.removeItem("handwriting_canvas_autosave");
    } catch (e) {
      console.warn("Unable to delete canvas content from localStorage:", e);
    }
    initializeCanvas();
  };

  // Download drawn canvas
  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `handdrawn_${category}_${Date.now()}.png`;
    a.click();
  };

  // Handle uploaded images
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        // Center and draw image proportionally
        let w = img.width;
        let h = img.height;
        const aspect = w / h;

        if (aspect > 1) {
          w = canvas.width;
          h = canvas.width / aspect;
        } else {
          h = canvas.height;
          w = canvas.height * aspect;
        }

        const dx = (canvas.width - w) / 2;
        const dy = (canvas.height - h) / 2;
        
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, dx, dy, w, h);
        saveHistory(canvas.toDataURL());
      };
    };
    reader.readAsDataURL(file);
  };

  // Trigger classification predict action
  const handlePredictTrigger = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onPredict(canvas.toDataURL("image/png"), category);
  };

  // Webcam scanning OCR functionalities
  const startCamera = async () => {
    try {
      setUseCam(true);
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 200);
    } catch (e) {
      alert("Unable to register webcam frame access: " + e);
      setUseCam(false);
    }
  };

  const closeCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
    }
    setUseCam(false);
  };

  const captureCameraFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Calculate crop ratio inside square camera overlay box
    const size = Math.min(video.videoWidth, video.videoHeight);
    const sx = (video.videoWidth - size) / 2;
    const sy = (video.videoHeight - size) / 2;

    ctx.drawImage(video, sx, sy, size, size, 0, 0, canvas.width, canvas.height);
    closeCamera();
    saveHistory(canvas.toDataURL());
  };

  // Unique identifier generation
  const uploadInputId = useId();

  return (
    <div className="space-y-6" id="canvas-portal-container">
      {/* Canvas Top Bar Controls & Segment selector */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm transition-all hover:shadow-md">
        <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 tracking-wider uppercase mb-3 block">
          Classification Type Target
        </label>
        <div className="grid grid-cols-4 gap-2">
          {(['digit', 'uppercase', 'lowercase', 'word'] as const).map((cat) => (
            <button
              key={cat}
              id={`cat-button-${cat}`}
              onClick={() => setCategory(cat)}
              className={`py-3 px-1 text-xs font-medium rounded-xl transition-all border outline-none cursor-pointer ${
                category === cat 
                  ? "bg-slate-900 dark:bg-indigo-600 border-slate-900 dark:border-indigo-600 text-white shadow-sm font-semibold scale-[1.02]" 
                  : "bg-slate-50 dark:bg-slate-950/40 border-slate-200/60 dark:border-slate-800 text-slate-600 dark:text-slate-350 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Main Drawing Stage Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Drawing Workspace Canvas */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col items-center">
          <div className="w-full flex justify-between items-center mb-4">
            <h3 className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              Interactive Canvas
            </h3>
            <span className="text-[10px] bg-slate-100 dark:bg-slate-950/60 text-slate-500 dark:text-slate-405 font-mono py-1 px-2.5 rounded-full uppercase">
              400x400 Input Buffer
            </span>
          </div>

          {/* Interactive Window and Draw Space */}
          <div className="relative w-full max-w-[360px] aspect-square rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 group shadow-inner">
            {!useCam ? (
              <canvas
                id="handwriting-drawing-canvas"
                ref={canvasRef}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUpOrLeave}
                onMouseLeave={handleMouseUpOrLeave}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                className="w-full h-full cursor-crosshair touch-none bg-white transition-opacity duration-300"
              />
            ) : (
              <div className="relative w-full h-full bg-black">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  className="w-full h-full object-cover scale-x-[-1]"
                />
                {/* Target overlay grid for handwritten documents */}
                <div className="absolute inset-8 border border-dashed border-amber-400 rounded-lg pointer-events-none flex items-center justify-center">
                  <span className="text-[9px] bg-amber-400 font-semibold text-black px-1.5 py-0.5 rounded uppercase">
                    Align handwriting inside frame
                  </span>
                </div>
                <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-2 px-4">
                  <button
                    onClick={captureCameraFrame}
                    className="flex-1 bg-amber-500 hover:bg-amber-600 text-slate-900 font-semibold py-2 px-3 rounded-lg text-xs"
                  >
                    Capture
                  </button>
                  <button
                    onClick={closeCamera}
                    className="flex-1 bg-slate-800 hover:bg-slate-700 text-white py-2 px-3 rounded-lg text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Standard Canvas Toolbar Widgets */}
          <div className="w-full mt-5 flex flex-wrap gap-2.5 justify-center border-t border-slate-100 dark:border-slate-800 pt-5">
            <button
              onClick={handleUndo}
              disabled={drawHistory.current.length <= 1}
              className="p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200/60 dark:border-slate-800 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-350 disabled:opacity-45 transition-sm cursor-pointer select-none"
              title="Undo Stroke"
              id="btn-undo-stroke"
            >
              <Undo className="w-4 h-4" />
            </button>
            <button
              onClick={handleClear}
              className="p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200/60 dark:border-slate-800 rounded-xl hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 text-slate-600 dark:text-slate-350 transition-sm cursor-pointer select-none"
              title="Reset Canvas"
              id="btn-clear-canvas"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              onClick={handleDownload}
              className="p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200/60 dark:border-slate-800 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-350 transition-sm cursor-pointer select-none"
              title="Save Image locally"
              id="btn-download-image"
            >
              <Download className="w-4 h-4" />
            </button>
            
            <label
              htmlFor={uploadInputId}
              className="p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200/60 dark:border-slate-800 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-350 cursor-pointer transition-sm select-none"
              title="Upload existing scan or photo"
              id="btn-upload-scan"
            >
              <Upload className="w-4 h-4" />
            </label>
            <input
              id={uploadInputId}
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />

            {!useCam ? (
              <button
                onClick={startCamera}
                className="p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200/60 dark:border-slate-800 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-350 transition-sm cursor-pointer select-none"
                title="Capture Document / Scanner with Camera"
                id="btn-camera-capture"
              >
                <Camera className="w-4 h-4" />
              </button>
            ) : null}
          </div>

          {/* Trigger Predict button */}
          <div className="w-full mt-4">
            <button
              onClick={handlePredictTrigger}
              disabled={isLoading}
              className="w-full bg-slate-900 dark:bg-indigo-600 hover:bg-slate-850 dark:hover:bg-indigo-500 text-white font-semibold py-3 px-4 rounded-xl shadow-lg hover:shadow-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer outline-none"
              id="btn-recognize-prediction"
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Processing Edge Pixels...
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4 text-emerald-400" />
                  Analyze with Conv2D Model
                </>
              )}
            </button>
          </div>
        </div>

        {/* Image Processing Pipeline Settings & Visual Simulations */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-5">
              <h3 className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Sliders className="w-4 h-4 text-indigo-500" />
                Pipeline Parameters
              </h3>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500">Pipeline Preview</span>
                <input 
                  type="checkbox" 
                  checked={showPipeline} 
                  onChange={(e) => setShowPipeline(e.target.checked)} 
                  className="rounded border-slate-200 dark:border-slate-800 text-slate-900 focus:ring-slate-900 w-3.5 h-3.5"
                />
              </div>
            </div>

            {/* Thickness and Color controllers */}
            <div className="space-y-4 mb-5">
              <div>
                <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300 mb-1.5">
                  <span className="font-medium">Brush Width</span>
                  <span className="font-mono bg-slate-100 dark:bg-slate-950 px-1.5 py-0.5 rounded text-[10px] text-slate-700 dark:text-slate-300">{penThickness}px</span>
                </div>
                <input
                  type="range"
                  min="4"
                  max="32"
                  value={penThickness}
                  onChange={(e) => setPenThickness(parseInt(e.target.value))}
                  className="w-full accent-slate-950 dark:accent-indigo-500 h-1.5 bg-slate-100 dark:bg-slate-950 rounded-lg cursor-pointer"
                />
              </div>

              <div>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2 block">Drawing Palette Color</span>
                <div className="flex gap-2.5">
                  {["#000000", "#1e3a8a", "#0f766e", "#be123c", "#eab308"].map((color) => (
                    <button
                      key={color}
                      onClick={() => setPenColor(color)}
                      style={{ backgroundColor: color }}
                      className={`w-7 h-7 rounded-full border transition-all cursor-pointer ${
                        penColor === color ? "ring-2 ring-offset-2 ring-slate-900 dark:ring-white ring-offset-white dark:ring-offset-slate-900 scale-110" : "border-slate-200 dark:border-slate-800"
                      }`}
                    />
                  ))}
                  <div className="flex items-center border border-slate-200/80 dark:border-slate-800 rounded-full px-2 py-0.5 bg-slate-50 dark:bg-slate-950 gap-1.5 ml-auto">
                    <Palette className="w-3.5 h-3.5 text-slate-500" />
                    <input
                      type="color"
                      value={penColor}
                      onChange={(e) => setPenColor(e.target.value)}
                      className="w-5 h-5 rounded-md border-0 p-0 overflow-hidden cursor-pointer bg-transparent"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Gray Threshold and Centering algorithms simulation */}
            <div className="border-t border-slate-100 dark:border-slate-850 pt-4 space-y-4">
              <span className="text-[11px] font-bold text-slate-400 dark:text-slate-550 uppercase tracking-widest block">Neural Preprocessors</span>
              
              <div>
                <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300 mb-1.5">
                  <span className="font-medium">Binary Threshold</span>
                  <span className="font-mono bg-indigo-50 dark:bg-indigo-950/40 text-indigo-750 dark:text-indigo-305 px-1.5 py-0.5 rounded text-[10px]" id="threshold-val-lbl">{thresholdVal} / 255</span>
                </div>
                <input
                  type="range"
                  min="30"
                  max="220"
                  value={thresholdVal}
                  onChange={(e) => setThresholdVal(parseInt(e.target.value))}
                  className="w-full accent-indigo-600 h-1.5 bg-slate-100 dark:bg-slate-950 rounded-lg cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300 mb-1.5">
                  <span className="font-medium">Dilation Cycles</span>
                  <span className="font-mono bg-indigo-50 dark:bg-indigo-950/40 text-indigo-750 dark:text-indigo-305 px-1.5 py-0.5 rounded text-[10px]">{dilationCycles}px kern</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="3"
                  value={dilationCycles}
                  onChange={(e) => setDilationCycles(parseInt(e.target.value))}
                  className="w-full accent-indigo-600 h-1.5 bg-slate-100 dark:bg-slate-950 rounded-lg cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Interactive Simulation Panel */}
          {showPipeline && (
            <div className="bg-slate-50 dark:bg-slate-955/40 border border-slate-200/40 dark:border-slate-800 p-4 rounded-2xl mt-4">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5 flex items-center gap-1">
                <Scissors className="w-3.5 h-3.5 text-slate-500" />
                Dilation/Bounding Preview
              </span>
              <div className="grid grid-cols-4 gap-2 text-center text-[9px] font-mono font-medium text-slate-550 dark:text-slate-400">
                <div className="bg-white dark:bg-slate-950 p-1.5 rounded-lg border border-slate-200/50 dark:border-slate-800 flex flex-col items-center justify-center">
                  <div className="w-7 h-7 rounded border border-slate-250 dark:border-slate-850 bg-slate-100 dark:bg-slate-900 flex items-center justify-center text-[10px] font-bold select-none text-slate-400">Gr</div>
                  <span className="mt-1 block text-[8px] text-slate-400">1. Gray</span>
                </div>
                <div className="bg-white dark:bg-slate-950 p-1.5 rounded-lg border border-slate-200/50 dark:border-slate-800 flex flex-col items-center justify-center">
                  <div className="w-7 h-7 rounded border border-slate-250 dark:border-slate-850 bg-indigo-500/10 flex items-center justify-center text-[10px] font-bold select-none text-indigo-600">Th</div>
                  <span className="mt-1 block text-[8px] text-slate-400">2. Adaptive</span>
                </div>
                <div className="bg-white dark:bg-slate-950 p-1.5 rounded-lg border border-slate-200/50 dark:border-slate-800 flex flex-col items-center justify-center">
                  <div className="w-7 h-7 rounded border border-slate-250 dark:border-slate-850 bg-slate-500/10 flex items-center justify-center text-[10px] font-bold select-none text-slate-600">Ce</div>
                  <span className="mt-1 block text-[8px] text-slate-400">3. Centered</span>
                </div>
                <div className="bg-white dark:bg-slate-950 p-1.5 rounded-lg border border-slate-205 dark:border-slate-800 flex flex-col items-center justify-center">
                  <div className="w-7 h-7 rounded border border-emerald-200/40 bg-emerald-500/10 flex items-center justify-center text-[10px] font-bold select-none text-emerald-600">28²</div>
                  <span className="mt-1 block text-[8px] text-emerald-600 font-semibold uppercase">4. Resized</span>
                </div>
              </div>
              <p className="text-[9.5px] leading-relaxed text-slate-400 dark:text-slate-500 mt-2.5">
                Before feedforward evaluation, drawing borders are trimmed using custom NumPy kernels. Automatic pixel weighting standardizes the sample size to 28x28 EMNIST tensors natively.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
