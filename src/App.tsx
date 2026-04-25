import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Video, 
  Mic, 
  Square, 
  Pause, 
  Play, 
  Download, 
  Trash2, 
  Clock, 
  History,
  Monitor,
  AlertCircle,
  X,
  Edit3
} from 'lucide-react';
import { useRecorder } from './useRecorder';
import { RecordingMode, Recording } from './types';
import SplashScreen from './components/SplashScreen';
import Editor from './components/Editor';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [view, setView] = useState<'home' | 'editor'>('home');
  const [editingRecording, setEditingRecording] = useState<Recording | null>(null);

  const { 
    state, 
    recordings, 
    error, 
    startRecording, 
    stopRecording, 
    pauseRecording, 
    resumeRecording, 
    deleteRecording,
    addRecording
  } = useRecorder();

  const [selectedRecording, setSelectedRecording] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [includeMic, setIncludeMic] = useState(true);
  const [includeSystemAudio, setIncludeSystemAudio] = useState(true);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  // Sync recorder error with local state to allow manual clearing
  useEffect(() => {
    if (error) setLocalError(error);
  }, [error]);

  // Handle PWA Install Prompt
  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') setDeferredPrompt(null);
    }
  };

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    return `${hrs > 0 ? hrs.toString().padStart(2, '0') + ':' : ''}${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const downloadRecording = (recording: Recording) => {
    const a = document.createElement('a');
    a.href = recording.url;
    a.download = `${recording.name}.${recording.type === 'video' ? 'webm' : 'webm'}`;
    a.click();
  };

  const handleEdit = (recording: Recording) => {
    setEditingRecording(recording);
    setView('editor');
  };

  const handleEditorClose = () => {
    setView('home');
    setEditingRecording(null);
  };

  const handleExport = (newRecording: Recording) => {
    addRecording(newRecording);
    setView('home');
    setEditingRecording(null);
    setSelectedRecording(newRecording.id);
  };

  const currentRecording = recordings.find(r => r.id === selectedRecording);

  if (showSplash) {
    return <SplashScreen onComplete={() => setShowSplash(false)} />;
  }

  if (view === 'editor' && editingRecording) {
    return (
      <Editor 
        recording={editingRecording} 
        onClose={handleEditorClose} 
        onExport={handleExport}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row mesh-bg overflow-hidden text-slate-100">
      {/* Sidebar / Library */}
      <aside className="w-full md:w-80 glass m-0 md:m-4 md:mr-0 md:rounded-2xl flex flex-col h-[40vh] md:h-[calc(100vh-2rem)] border-0">
        <div className="p-6 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8">
              <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_8px_rgba(236,72,153,0.3)]">
                <circle cx="50" cy="50" r="45" fill="none" stroke="#ec4899" strokeWidth="6" strokeDasharray="200 80" />
                <path d="M55 35 L55 65 L80 50 Z" fill="#ec4899" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-pink-400 to-blue-400 bg-clip-text text-transparent italic">
                RecVibe
              </h1>
              <p className="text-[10px] text-zinc-500 uppercase tracking-widest mt-0.5">Studio Edition</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {deferredPrompt && (
              <button 
                onClick={handleInstall}
                className="p-1 px-2 rounded-md bg-pink-500/10 text-pink-400 hover:bg-pink-500/20 text-[10px] font-bold uppercase tracking-wider border border-pink-500/20 transition-all shrink-0"
              >
                Install
              </button>
            )}
            <span className="text-[10px] text-blue-400 font-mono tracking-tighter bg-blue-500/10 px-2 py-0.5 rounded-full shrink-0">{recordings.length} ITEMS</span>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
          {recordings.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-zinc-600 space-y-3 py-10">
              <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center">
                <History size={24} strokeWidth={1} />
              </div>
              <p className="text-[10px] font-mono uppercase tracking-widest">Library Empty</p>
            </div>
          ) : (
            recordings.map((rec) => (
              <motion.div
                layout
                key={rec.id}
                onClick={() => setSelectedRecording(rec.id)}
                className={`group p-3 rounded-xl border transition-all ${
                  selectedRecording === rec.id 
                    ? 'border-blue-500/50 bg-blue-500/10' 
                    : 'border-white/5 bg-white/5 hover:bg-white/10'
                }`}
              >
                <div className="flex justify-between items-start mb-2">
                  <div className={`p-2 rounded-lg ${rec.type === 'video' ? 'bg-blue-500/20 text-blue-400' : 'bg-purple-500/20 text-purple-400'}`}>
                    {rec.type === 'video' ? <Video size={14} /> : <Mic size={14} />}
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-all">
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleEdit(rec); }}
                      className="p-1 px-2 rounded-md hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"
                      title="Edit"
                    >
                      <Edit3 size={12} />
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); downloadRecording(rec); }}
                      className="p-1 px-2 rounded-md hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"
                    >
                      <Download size={12} />
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); deleteRecording(rec.id); if(selectedRecording === rec.id) setSelectedRecording(null); }}
                      className="p-1 px-2 rounded-md hover:bg-red-500/20 text-zinc-400 hover:text-red-400 transition-colors"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
                <h3 className="text-xs font-medium text-slate-200 truncate mb-1">{rec.name}</h3>
                <div className="flex justify-between items-center text-[10px] font-mono text-slate-500">
                  <span>{new Date(rec.timestamp).toLocaleDateString()}</span>
                  <span className="flex items-center gap-1 font-bold">{formatTime(rec.duration)}</span>
                </div>
              </motion.div>
            ))
          )}
        </div>
      </aside>

      {/* Main Container */}
      <main className="flex-1 flex flex-col p-4 gap-4 h-[60vh] md:h-screen">
        {/* Error Overlay */}
        <AnimatePresence>
          {localError && (
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="absolute top-4 left-1/2 -translate-x-1/2 z-50 bg-red-950/90 border border-red-500/50 backdrop-blur-md px-6 py-4 rounded-2xl flex flex-col items-center gap-4 text-red-100 shadow-2xl max-w-md text-center"
            >
              <div className="flex items-start justify-between w-full">
                <div className="flex items-center gap-3">
                  <AlertCircle size={20} className="shrink-0 text-red-400" />
                  <span className="text-sm font-medium text-left">{localError}</span>
                </div>
                <button 
                  onClick={() => setLocalError(null)}
                  className="p-1 hover:bg-white/10 rounded-lg transition-colors ml-4"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="flex gap-3 w-full">
                <button 
                  onClick={() => window.open(window.location.href, '_blank')}
                  className="flex-1 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors border border-white/5"
                >
                  Open in New Tab
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Content Area */}
        <div className="flex-1 flex flex-col items-center justify-center p-2 relative">
          <AnimatePresence mode="wait">
            {!selectedRecording ? (
              <motion.div 
                key="setup"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.05 }}
                className="w-full h-full glass rounded-3xl flex flex-col items-center justify-center p-8 text-center space-y-12"
              >
                <div className="space-y-4">
                  <div className="inline-block p-6 rounded-[2.5rem] bg-white/5 border border-white/10 shadow-2xl mb-4">
                    <Monitor size={48} className="text-blue-400" strokeWidth={1} />
                  </div>
                  <h1 className="text-4xl font-bold tracking-tight bg-gradient-to-br from-white to-zinc-500 bg-clip-text text-transparent">
                    Capture in High Fidelity
                  </h1>
                  
                  {/* Audio Source Options */}
                  <div className="flex items-center justify-center gap-6 mt-8 p-4 rounded-2xl bg-white/5 border border-white/5 max-w-sm mx-auto">
                    <label className="flex items-center gap-2 cursor-pointer group">
                      <div className={`w-4 h-4 rounded border transition-all flex items-center justify-center ${includeMic ? 'bg-purple-500 border-purple-400' : 'border-white/20'}`}>
                        <input 
                          type="checkbox" 
                          checked={includeMic} 
                          onChange={(e) => setIncludeMic(e.target.checked)}
                          className="hidden"
                        />
                        {includeMic && <div className="w-2 h-2 bg-white rounded-sm" />}
                      </div>
                      <span className={`text-[10px] uppercase tracking-widest font-bold ${includeMic ? 'text-purple-400' : 'text-zinc-500'}`}>Include Mic</span>
                    </label>

                    <div className="w-px h-4 bg-white/10" />

                    <label className="flex items-center gap-2 cursor-pointer group">
                      <div className={`w-4 h-4 rounded border transition-all flex items-center justify-center ${includeSystemAudio ? 'bg-blue-500 border-blue-400' : 'border-white/20'}`}>
                        <input 
                          type="checkbox" 
                          checked={includeSystemAudio} 
                          onChange={(e) => setIncludeSystemAudio(e.target.checked)}
                          className="hidden"
                        />
                        {includeSystemAudio && <div className="w-2 h-2 bg-white rounded-sm" />}
                      </div>
                      <span className={`text-[10px] uppercase tracking-widest font-bold ${includeSystemAudio ? 'text-blue-400' : 'text-zinc-500'}`}>System Audio</span>
                    </label>
                  </div>

                  <p className="text-slate-400 font-medium text-sm max-w-sm mx-auto mt-4">
                    Professional recording for your screen, tabs, and voice.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-md mx-auto">
                  <button
                    onClick={() => startRecording('screen', { includeMic, includeSystemAudio })}
                    className="group flex flex-col items-center gap-4 p-8 rounded-2xl border border-white/5 bg-white/5 hover:bg-white/10 hover:border-blue-500/30 transition-all duration-300"
                  >
                    <div className="p-3 rounded-xl bg-blue-500/20 group-hover:scale-110 transition-all text-blue-400">
                      <Monitor />
                    </div>
                    <div className="text-center">
                      <span className="block font-bold text-[10px] uppercase tracking-widest mb-1">Screen</span>
                      <span className="text-[10px] text-zinc-500 font-mono">System Audio</span>
                    </div>
                  </button>

                  <button
                    onClick={() => startRecording('audio')}
                    className="group flex flex-col items-center gap-4 p-8 rounded-2xl border border-white/5 bg-white/5 hover:bg-white/10 hover:border-purple-500/30 transition-all duration-300"
                  >
                    <div className="p-3 rounded-xl bg-purple-500/20 group-hover:scale-110 transition-all text-purple-400">
                      <Mic />
                    </div>
                    <div className="text-center">
                      <span className="block font-bold text-[10px] uppercase tracking-widest mb-1">Microphone</span>
                      <span className="text-[10px] text-zinc-500 font-mono">Opus Encoding</span>
                    </div>
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div 
                key="preview"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="w-full h-full glass rounded-3xl flex flex-col overflow-hidden"
              >
                <div className="flex items-center justify-between p-4 border-b border-white/10">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${currentRecording?.type === 'video' ? 'bg-blue-500/20 text-blue-400' : 'bg-purple-500/20 text-purple-400'}`}>
                      {currentRecording?.type === 'video' ? <Video size={16} /> : <Mic size={16} />}
                    </div>
                    <h3 className="font-medium text-sm text-slate-300">{currentRecording?.name}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => handleEdit(currentRecording!)}
                      className="flex items-center gap-2 px-3 py-1.5 bg-blue-500/20 hover:bg-blue-500/40 text-blue-400 rounded-lg text-xs font-bold uppercase tracking-wider transition-all"
                    >
                      <Edit3 size={14} /> Edit Recording
                    </button>
                    <button 
                      onClick={() => setSelectedRecording(null)}
                      className="p-2 hover:bg-white/10 rounded-lg text-slate-500 hover:text-white transition-all"
                    >
                      <X size={20} />
                    </button>
                  </div>
                </div>
                <div className="flex-1 flex items-center justify-center relative">
                  {currentRecording?.type === 'video' ? (
                    <video 
                      src={currentRecording.url} 
                      controls 
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="w-full flex flex-col items-center gap-6 p-12">
                      <div className="w-32 h-32 rounded-full glass flex items-center justify-center rec-glow">
                        <Mic size={48} className="text-purple-400" />
                      </div>
                      <audio src={currentRecording?.url} controls className="w-full max-w-md" />
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Global Toolbar */}
        <div className="pb-4">
          <div className="glass rounded-2xl p-4 flex items-center justify-center gap-12 px-12 shadow-2xl">
            {state.isRecording ? (
              <>
                <button
                  onClick={state.isPaused ? resumeRecording : pauseRecording}
                  className="flex flex-col items-center gap-1 opacity-60 hover:opacity-100 transition-opacity"
                >
                  <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center border border-white/10">
                    {state.isPaused ? <Play size={18} className="fill-current text-blue-400" /> : <Pause size={18} className="fill-current text-white" />}
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider">{state.isPaused ? 'Resume' : 'Pause'}</span>
                </button>
                
                <div className="flex flex-col items-center gap-1">
                  <button
                    onClick={stopRecording}
                    className="group relative flex items-center justify-center"
                  >
                    <div className="absolute -inset-4 bg-red-500/20 rounded-full animate-pulse" />
                    <div className="w-14 h-14 rounded-full bg-red-500 flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform relative z-10">
                      <Square size={20} className="fill-current text-white" />
                    </div>
                  </button>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-red-400 mt-4">
                    {formatTime(state.duration)}
                  </span>
                </div>

                <div className="flex flex-col items-center gap-1 opacity-60 hover:opacity-100 transition-opacity">
                  <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center border border-white/10">
                    <AlertCircle size={18} className={state.isPaused ? "text-amber-400" : "text-emerald-400"} />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider">{state.isPaused ? 'PAUSED' : 'LIVE'}</span>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-8">
                <button 
                  onClick={() => startRecording('screen', { includeMic, includeSystemAudio })}
                  className="flex flex-col items-center gap-1 group"
                >
                  <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center border border-white/10 group-hover:bg-blue-500 group-hover:border-blue-400 transition-all group-hover:text-white text-blue-400">
                    <Monitor size={18} />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-60 group-hover:opacity-100">Screen</span>
                </button>
                <button 
                  onClick={() => startRecording('audio')}
                  className="flex flex-col items-center gap-1 group"
                >
                  <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center border border-white/10 group-hover:bg-purple-500 group-hover:border-purple-400 transition-all group-hover:text-white text-purple-400">
                    <Mic size={18} />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-60 group-hover:opacity-100">Audio</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
