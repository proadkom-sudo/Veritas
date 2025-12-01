import React, { useState, useEffect } from 'react';
import Layout from './components/Layout';
import Scanner from './components/Scanner';
import ResultView from './components/ResultView';
import Dashboard from './components/Dashboard';
import BatchResults from './components/BatchResults';
import { ViewState, FileData, AnalysisResult, AnalysisStatus, HistoryItem, BatchAnalysisResult } from './types';
import { analyzeContent, fileToBase64 } from './services/geminiService';

const FORENSIC_STEPS = [
  "INITIALIZING NEURAL LAYERS...",
  "EXTRACTING FREQUENCY DOMAIN DATA...",
  "DETECTING GAN NOISE FINGERPRINTS...",
  "COMPARING DIFFUSION SIGNATURES...",
  "ANALYZING BIOMETRIC TOPOLOGY...",
  "VALIDATING PHOTOMETRIC CONSISTENCY...",
  "CHECKING TEMPORAL COHERENCE...",
  "CROSS-REFERENCING C2PA METADATA...",
  "FINALIZING PROBABILISTIC MODEL..."
];

const App: React.FC = () => {
  const [view, setView] = useState<ViewState>(ViewState.HOME);
  const [status, setStatus] = useState<AnalysisStatus>(AnalysisStatus.IDLE);
  
  // Single Mode State
  const [currentFile, setCurrentFile] = useState<FileData | null>(null);
  const [currentResult, setCurrentResult] = useState<AnalysisResult | null>(null);
  
  // Batch Mode State
  const [batchQueue, setBatchQueue] = useState<File[]>([]);
  const [batchResults, setBatchResults] = useState<BatchAnalysisResult[]>([]);
  const [batchProgress, setBatchProgress] = useState(0);

  // Global History
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [scanStep, setScanStep] = useState(0);
  const [scanText, setScanText] = useState("");

  // Simulate loading screen on initial mount
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 1500);
    return () => clearTimeout(timer);
  }, []);

  // Cycling forensic steps during scanning
  useEffect(() => {
    if (view === ViewState.SCANNING) {
      const steps = FORENSIC_STEPS;
      const interval = setInterval(() => {
        setScanStep((prev) => (prev + 1) % steps.length);
        setScanText(steps[scanStep % steps.length]);
      }, 500);
      return () => clearInterval(interval);
    } else {
      setScanStep(0);
    }
  }, [view]);

  // Process Batch Queue
  useEffect(() => {
    const processQueue = async () => {
      if (view === ViewState.BATCH_PROCESSING && batchQueue.length > 0) {
        const file = batchQueue[0];
        const remaining = batchQueue.slice(1);
        
        try {
           const base64 = await fileToBase64(file);
           const previewUrl = URL.createObjectURL(file);
           
           const result = await analyzeContent(base64, file.type);
           
           const batchResult: BatchAnalysisResult = {
             fileName: file.name,
             result: result,
             thumbnail: previewUrl
           };
           
           setBatchResults(prev => [...prev, batchResult]);
           
           setHistory(prev => [{
             ...result,
             id: crypto.randomUUID(),
             thumbnail: previewUrl
           }, ...prev]);

        } catch (error) {
           console.error(`Failed to process ${file.name}`, error);
        }

        setBatchQueue(remaining);
        setBatchProgress(prev => prev + 1);

        if (remaining.length === 0) {
           setView(ViewState.BATCH_RESULT);
           setStatus(AnalysisStatus.COMPLETE);
        }
      }
    };

    if (view === ViewState.BATCH_PROCESSING && batchQueue.length > 0) {
       processQueue();
    }
  }, [view, batchQueue]);


  const handleScanStart = async (files: File[]) => {
    if (files.length === 0) return;

    if (files.length === 1) {
      // Single File Mode
      const file = files[0];
      try {
        const previewUrl = URL.createObjectURL(file);
        const base64 = await fileToBase64(file);
        
        setCurrentFile({
          file,
          previewUrl,
          mimeType: file.type,
          base64
        });
        
        setStatus(AnalysisStatus.ANALYZING);
        setView(ViewState.SCANNING);

        // Default Forensic Mode
        const result = await analyzeContent(base64, file.type);
        setCurrentResult(result);
        
        setHistory(prev => [{
          ...result,
          id: crypto.randomUUID(),
          thumbnail: previewUrl,
        }, ...prev]);

        setStatus(AnalysisStatus.COMPLETE);
        setView(ViewState.RESULT);

      } catch (error) {
        console.error(error);
        setStatus(AnalysisStatus.ERROR);
        alert("Analysis failed. Please try again.");
        setView(ViewState.HOME);
      }
    } else {
      // Batch Mode
      setBatchQueue(files);
      setBatchResults([]);
      setBatchProgress(0);
      setView(ViewState.BATCH_PROCESSING);
      setStatus(AnalysisStatus.ANALYZING);
    }
  };

  const resetScanner = () => {
    setCurrentFile(null);
    setCurrentResult(null);
    setBatchQueue([]);
    setBatchResults([]);
    setStatus(AnalysisStatus.IDLE);
    setView(ViewState.HOME);
  };

  if (loading) {
    return (
      <div className="h-screen w-full bg-black flex flex-col items-center justify-center text-white font-mono">
         <div className="w-24 h-1 bg-white/10 overflow-hidden mb-4 rounded-full">
            <div className="h-full bg-neon-blue w-full animate-scan" style={{ animationDuration: '1s' }}></div>
         </div>
         <div className="text-[10px] tracking-[0.5em] text-white/50 animate-pulse">SYSTEM INITIALIZING</div>
      </div>
    );
  }

  return (
    <Layout currentView={view} onNavigate={setView}>
      
      {/* HOME / SCANNER */}
      {view === ViewState.HOME && (
        <div className="flex-1 flex flex-col items-center justify-center relative p-6">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] md:w-[800px] md:h-[800px] bg-white/[0.02] rounded-full blur-3xl pointer-events-none"></div>
          
          <div className="relative z-10 text-center mb-10 md:mb-16 animate-fade-in-up">
            <h1 className="text-4xl md:text-7xl font-bold tracking-tighter mb-4 text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.1)]">
              TRUTH IN PIXELS
            </h1>
            <p className="text-xs md:text-sm text-white/40 font-mono tracking-widest max-w-xs md:max-w-lg mx-auto leading-relaxed uppercase">
              Advanced forensic AI layer detecting synthetic media traces in real-time.
            </p>
          </div>
          
          <Scanner onScanStart={handleScanStart} />
        </div>
      )}

      {/* SCANNING STATE (SINGLE) */}
      {view === ViewState.SCANNING && (
        <div className="flex-1 flex flex-col items-center justify-center relative p-6 md:p-10">
          <div className="relative w-48 h-48 md:w-80 md:h-80 rounded-full border border-white/10 flex items-center justify-center bg-black/50 backdrop-blur-md overflow-hidden group">
             {/* Scanning Line */}
             <div className="absolute inset-0 w-full h-1 bg-neon-blue/50 shadow-[0_0_20px_#00f3ff] animate-scan z-20"></div>
             
             {/* Preview Image */}
             {currentFile?.previewUrl && (
               <img 
                 src={currentFile.previewUrl} 
                 className="absolute inset-0 w-full h-full object-cover opacity-40 mix-blend-screen filter grayscale contrast-125" 
                 alt="Scanning" 
               />
             )}
             
             {/* Tech Circles */}
             <div className="absolute w-[90%] h-[90%] border border-dashed border-white/20 rounded-full animate-spin-slow"></div>
             <div className="absolute w-[60%] h-[60%] border border-white/10 rounded-full animate-ping"></div>
          </div>
          
          <div className="mt-8 md:mt-12 text-center px-4 w-full max-w-md">
             <div className="text-neon-blue font-mono text-xs md:text-sm tracking-widest mb-2 animate-pulse truncate mx-auto">
               {scanText}
             </div>
             <div className="h-0.5 w-32 md:w-48 bg-white/10