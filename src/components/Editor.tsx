import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence, Reorder } from 'motion/react';
import { 
  X, 
  Scissors, 
  Split, 
  Trash2, 
  Volume2, 
  Save, 
  Play, 
  Pause, 
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Clock,
  Sparkles,
  Mic,
  GripVertical
} from 'lucide-react';
import { Recording } from '../types';
import { 
  decodeAudio, 
  trimAudio, 
  enhanceAudio, 
  mergeAudioBuffers, 
  audioBufferToWav 
} from '../lib/audioProcessing';

interface Segment {
  id: string;
  start: number;
  end: number;
  duration: number;
  gain: number;
}

interface EditorProps {
  recording: Recording;
  onClose: () => void;
  onExport: (newRecording: Recording) => void;
}

export default function Editor({ recording, onClose, onExport }: EditorProps) {
  const [segments, setSegments] = useState<Segment[]>([
    {
      id: crypto.randomUUID(),
      start: 0,
      end: recording.duration,
      duration: recording.duration,
      gain: 1,
    }
  ]);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [currentSegmentIndex, setCurrentSegmentIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const timelineTrackRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);

  const activeMedia = recording.type === 'video' ? videoRef : audioRef;

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isExporting) {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPlaying, isExporting, currentSegmentIndex]);

  // Handle Playback across segments
  useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(() => {
      const media = activeMedia.current;
      if (!media) return;

      const currentSec = media.currentTime;
      const segment = segments[currentSegmentIndex];

      if (currentSec >= segment.end) {
        if (currentSegmentIndex < segments.length - 1) {
          const nextIndex = currentSegmentIndex + 1;
          setCurrentSegmentIndex(nextIndex);
          media.currentTime = segments[nextIndex].start;
          media.play().catch(() => {
            // Handle interrupted play requests gracefully
          });
        } else {
          setIsPlaying(false);
          media.pause();
        }
      }
      
      // Calculate total elapsed time based on segments
      let totalElapsed = 0;
      for (let i = 0; i < currentSegmentIndex; i++) {
        totalElapsed += segments[i].duration;
      }
      totalElapsed += (currentSec - segment.start);
      setCurrentTime(totalElapsed);
    }, 50);

    return () => clearInterval(interval);
  }, [isPlaying, currentSegmentIndex, segments, activeMedia, recording.type]);

  const togglePlay = () => {
    const media = activeMedia.current;
    if (!media) return;

    if (isPlaying) {
      media.pause();
    } else {
      // Seek to correct segment start if we are at the end
      const segment = segments[currentSegmentIndex];
      if (media.currentTime < segment.start || media.currentTime >= segment.end) {
        media.currentTime = segment.start;
      }
      media.play().catch(() => {
        // Handle interrupted play requests gracefully
      });
    }
    setIsPlaying(!isPlaying);
  };

  const handleSplit = () => {
    const media = activeMedia.current;
    if (!media) return;

    // Use currentTime (scrubbed or playing) to find the split point
    const splitTime = media.currentTime;
    const segment = segments[currentSegmentIndex];

    if (splitTime <= segment.start + 0.1 || splitTime >= segment.end - 0.1) return;

    const newSegments = [...segments];
    const firstPart = {
      ...segment,
      end: splitTime,
      duration: splitTime - segment.start,
    };
    const secondPart = {
      id: crypto.randomUUID(),
      start: splitTime,
      end: segment.end,
      duration: segment.end - splitTime,
      gain: segment.gain,
    };

    newSegments.splice(currentSegmentIndex, 1, firstPart, secondPart);
    setSegments(newSegments);
  };

  const handleTrim = (id: string, side: 'left' | 'right', delta: number) => {
    setSegments(prev => prev.map(s => {
      if (s.id !== id) return s;
      const newS = { ...s };
      if (side === 'left') {
        const newStart = Math.max(0, Math.min(s.end - 0.2, s.start + delta));
        newS.start = newStart;
      } else {
        const newEnd = Math.max(s.start + 0.2, Math.min(recording.duration, s.end + delta));
        newS.end = newEnd;
      }
      newS.duration = newS.end - newS.start;
      return newS;
    }));
  };

  const scrubToTime = (time: number) => {
    const media = activeMedia.current;
    if (!media) return;

    // Find which segment this total timeline time falls into
    let accumulated = 0;
    let foundIndex = 0;
    let timeInSegment = 0;

    for (let i = 0; i < segments.length; i++) {
      if (time >= accumulated && time <= accumulated + segments[i].duration) {
        foundIndex = i;
        timeInSegment = segments[i].start + (time - accumulated);
        break;
      }
      accumulated += segments[i].duration;
    }

    // Edge case for clicking past the end
    if (time >= accumulated) {
      foundIndex = segments.length - 1;
      timeInSegment = segments[foundIndex].end;
    }

    setCurrentSegmentIndex(foundIndex);
    media.currentTime = timeInSegment;
    setCurrentTime(time);
  };

  const handleTimelineInteraction = (e: React.MouseEvent | React.TouchEvent) => {
    if (!timelineTrackRef.current) return;
    const rect = timelineTrackRef.current.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const pos = (x - rect.left) / rect.width;
    const targetTime = pos * totalDuration;
    scrubToTime(targetTime);
  };

  const handleTimelineMouseMove = (e: React.MouseEvent) => {
    if (!timelineTrackRef.current) return;
    const rect = timelineTrackRef.current.getBoundingClientRect();
    const pos = (e.clientX - rect.left) / rect.width;
    setHoverTime(pos * totalDuration);
  };

  const handleDeleteSegment = (id: string) => {
    if (segments.length <= 1) return;
    const index = segments.findIndex(s => s.id === id);
    const newSegments = segments.filter(s => s.id !== id);
    setSegments(newSegments);
    
    if (currentSegmentIndex >= index) {
      const nextIndex = Math.max(0, currentSegmentIndex - 1);
      setCurrentSegmentIndex(nextIndex);
      if (activeMedia.current) activeMedia.current.currentTime = newSegments[nextIndex].start;
    }
  };

  const handleEnhance = (id: string) => {
    setSegments(prev => prev.map(s => 
      s.id === id ? { ...s, gain: s.gain === 1 ? 2.5 : 1 } : s
    ));
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 100);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
  };

  const totalDuration = segments.reduce((acc, s) => acc + s.duration, 0);

  const handleExport = async () => {
    setIsExporting(true);
    
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      
      // 1. Decode original recording
      const originalBuffer = await decodeAudio(recording.blob, audioCtx);
      
      // 2. Process each segment
      const processedBuffers = segments.map(seg => {
        // Trim the segment
        let buffer = trimAudio(originalBuffer, seg.start, seg.end, audioCtx);
        
        // Enhance if requested
        if (seg.gain > 1) {
          buffer = enhanceAudio(buffer, audioCtx, seg.gain);
        }
        
        return buffer;
      });
      
      // 3. Merge segments
      const finalBuffer = mergeAudioBuffers(processedBuffers, audioCtx);
      
      // 4. Encode to WAV
      const finalBlob = audioBufferToWav(finalBuffer);
      const finalUrl = URL.createObjectURL(finalBlob);
      
      const newRecording: Recording = {
        id: crypto.randomUUID(),
        url: finalUrl,
        name: `Edited - ${recording.name}`,
        type: 'audio', // Exported result is audio/wav
        duration: totalDuration,
        timestamp: Date.now(),
        blob: finalBlob,
      };

      onExport(newRecording);
      
    } catch (err) {
      console.error('Export failed:', err);
      // In a real app, show a toast here
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-[#050507] flex flex-col overflow-hidden">
      {/* Header */}
      <header className="p-4 border-b border-white/10 flex items-center justify-between glass">
        <div className="flex items-center gap-4">
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-xl transition-all">
            <X size={20} />
          </button>
          <div className="h-6 w-px bg-white/10" />
          <div>
            <h2 className="text-sm font-bold tracking-tight italic">RecVibe Editor</h2>
            <p className="text-[10px] text-zinc-500 uppercase tracking-widest">{recording.name}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 flex items-center gap-2">
            <Clock size={14} className="text-blue-400" />
            <span className="font-mono text-xs tabular-nums">{formatTime(currentTime)} / {formatTime(totalDuration)}</span>
          </div>
          <button 
            onClick={handleExport}
            disabled={isExporting}
            className="flex items-center gap-2 px-4 py-2 bg-pink-600 hover:bg-pink-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl text-xs font-bold uppercase tracking-wider transition-all shadow-lg shadow-pink-600/20"
          >
            {isExporting ? <Sparkles size={14} className="animate-spin" /> : <Save size={14} />}
            {isExporting ? 'Exporting...' : 'Export Edit'}
          </button>
        </div>
      </header>

      {/* Main Preview */}
      <main className="flex-1 flex flex-col md:flex-row p-6 gap-6 min-h-0 bg-transparent">
        <div className="flex-[3] flex flex-col gap-4">
          <div className="flex-1 glass rounded-3xl overflow-hidden relative group">
            {recording.type === 'video' ? (
              <video 
                ref={videoRef}
                src={recording.url} 
                className="w-full h-full object-contain"
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-8 p-12 relative overflow-hidden">
                <audio ref={audioRef} src={recording.url} />
                <motion.div 
                  animate={{ 
                    scale: isPlaying ? [1, 1.1, 1] : 1,
                    opacity: isPlaying ? [0.5, 0.8, 0.5] : 0.5
                  }}
                  transition={{ duration: 2, repeat: Infinity }}
                  className="w-48 h-48 rounded-full bg-blue-500/20 flex items-center justify-center blur-2xl absolute"
                />
                <div className="w-40 h-40 rounded-full glass border-2 border-white/10 flex items-center justify-center shadow-2xl relative z-10">
                  <Mic size={64} className="text-blue-400" />
                  <AnimatePresence>
                    {segments[currentSegmentIndex].gain > 1 && (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0 }}
                        className="absolute -top-2 -right-2 p-3 rounded-full bg-pink-500 text-white shadow-lg"
                      >
                        <Sparkles size={16} />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                <div className="text-center relative z-10">
                  <h3 className="font-bold text-xl text-white/90">Audio Fidelity</h3>
                  <p className="text-zinc-500 text-xs mt-2 uppercase tracking-widest font-mono">
                    Segment {currentSegmentIndex + 1} / {segments.length}
                  </p>
                </div>
              </div>
            )}

            {/* Playback Overlay */}
            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer pointer-events-none">
              <div className="w-16 h-16 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20">
                {isPlaying ? <Pause size={32} /> : <Play size={32} className="ml-1" />}
              </div>
            </div>
          </div>

          {/* Quick Tools */}
          <div className="flex items-center justify-center gap-4 py-2">
            <button 
              onClick={handleSplit}
              className="flex flex-col items-center gap-2 group"
            >
              <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 hover:border-blue-500/50 transition-all text-blue-400">
                <Split size={20} />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-widest opacity-60">Split</span>
            </button>

            <button 
              onClick={togglePlay}
              className="group flex flex-col items-center gap-2"
            >
              <div className="w-16 h-16 rounded-3xl bg-white/10 flex items-center justify-center hover:bg-white/20 shadow-2xl transition-all border border-white/10">
                {isPlaying ? <Pause size={28} className="fill-current" /> : <Play size={28} className="fill-current ml-1" />}
              </div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-white/40">Space</span>
            </button>

            <button 
              onClick={() => handleEnhance(segments[currentSegmentIndex].id)}
              className="flex flex-col items-center gap-2 group"
            >
              <div className={`w-12 h-12 rounded-2xl bg-white/5 border flex items-center justify-center transition-all ${
                segments[currentSegmentIndex].gain > 1 
                ? 'bg-pink-500 border-pink-400 text-white shadow-lg shadow-pink-500/20' 
                : 'border-white/10 hover:bg-white/10 hover:border-pink-500/50 text-pink-400'
              }`}>
                <Volume2 size={20} />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-widest opacity-60">Enhance</span>
            </button>
          </div>
        </div>

        {/* Info Panel */}
        <aside className="flex-1 glass rounded-3xl p-6 space-y-6 flex flex-col min-w-[280px]">
          <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-500">Segment Inspector</h3>
          
          <div className="flex-1 space-y-4 overflow-y-auto custom-scrollbar pr-2">
            {segments.map((seg, idx) => (
              <div 
                key={seg.id}
                onClick={() => {
                  setCurrentSegmentIndex(idx);
                  if (activeMedia.current) activeMedia.current.currentTime = seg.start;
                }}
                className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                  currentSegmentIndex === idx 
                  ? 'bg-blue-500/10 border-blue-500/50 shadow-lg shadow-blue-500/5' 
                  : 'bg-white/5 border-white/5 hover:border-white/10'
                }`}
              >
                <div className="flex justify-between items-center mb-3">
                  <span className="text-[10px] font-mono text-zinc-500 font-bold">BLOCK {idx + 1}</span>
                  <div className="flex gap-2">
                    {seg.gain > 1 && <span className="p-1 rounded bg-pink-500 text-white"><Sparkles size={10} /></span>}
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleDeleteSegment(seg.id); }}
                      className="text-zinc-500 hover:text-red-400 transition-colors"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
                <div className="flex justify-between items-end">
                  <div className="flex items-center gap-1.5 text-xs font-mono font-medium text-slate-300">
                    {formatTime(seg.duration)}
                  </div>
                  <div className="text-[10px] text-zinc-500 font-mono">
                    {seg.start.toFixed(1)}s - {seg.end.toFixed(1)}s
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-white/10">
            <div className="flex justify-between text-[11px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
              <span>Total Workload</span>
              <span className="text-blue-400">{segments.length} Nodes</span>
            </div>
            <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
               <div className="h-full bg-blue-500 w-full" />
            </div>
          </div>
        </aside>
      </main>

      {/* Timeline Footer */}
      <footer className="h-56 border-t border-white/10 glass flex flex-col p-6 gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button 
               onClick={() => setZoom(Math.max(1, zoom - 0.5))}
               className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-zinc-500 hover:text-white"
            >
              <Minimize2 size={16} />
            </button>
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Timeline Zoom {zoom.toFixed(1)}x</span>
            <button 
               onClick={() => setZoom(Math.min(5, zoom + 0.5))}
               className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-zinc-500 hover:text-white"
            >
              <Maximize2 size={16} />
            </button>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
             <Volume2 size={14} className="text-pink-500" /> Stereo Masters
          </div>
        </div>

        {/* Timeline Track */}
        <div 
          className="flex-1 relative flex items-center bg-black/40 rounded-2xl border border-white/5 overflow-hidden cursor-crosshair group-timeline"
          onMouseDown={(e) => { setIsScrubbing(true); handleTimelineInteraction(e); }}
          onMouseMove={(e) => {
            handleTimelineMouseMove(e);
            if (isScrubbing) handleTimelineInteraction(e);
          }}
          onMouseUp={() => setIsScrubbing(false)}
          onMouseLeave={() => { setIsScrubbing(false); setHoverTime(null); }}
        >
          <div ref={timelineTrackRef} className="absolute inset-0 flex items-center px-4 gap-1 min-w-full">
            {segments.map((seg, idx) => (
              <div 
                key={seg.id} 
                style={{ width: `${(seg.duration / totalDuration) * 100}%` }}
                className={`h-24 rounded-xl border-2 transition-all flex flex-col justify-center relative group/seg shrink-0 ${
                  currentSegmentIndex === idx 
                  ? 'bg-blue-500/30 border-blue-400/50' 
                  : 'bg-white/10 border-white/10 hover:bg-white/15'
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentSegmentIndex(idx);
                  if (activeMedia.current) activeMedia.current.currentTime = seg.start;
                }}
              >
                {/* Trim Handles */}
                <div 
                  className="absolute left-0 top-0 bottom-0 w-3 cursor-ew-resize hover:bg-white/20 flex items-center justify-center z-30"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    const startX = e.clientX;
                    const onMove = (moveEvent: MouseEvent) => {
                      const deltaX = moveEvent.clientX - startX;
                      const timeDelta = (deltaX / timelineTrackRef.current!.offsetWidth) * totalDuration;
                      handleTrim(seg.id, 'left', timeDelta);
                    };
                    const onUp = () => {
                      window.removeEventListener('mousemove', onMove);
                      window.removeEventListener('mouseup', onUp);
                    };
                    window.addEventListener('mousemove', onMove);
                    window.addEventListener('mouseup', onUp);
                  }}
                >
                  <div className="w-1 h-8 bg-blue-400/50 rounded-full" />
                </div>

                <div 
                  className="absolute right-0 top-0 bottom-0 w-3 cursor-ew-resize hover:bg-white/20 flex items-center justify-center z-30"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    const startX = e.clientX;
                    const onMove = (moveEvent: MouseEvent) => {
                      const deltaX = moveEvent.clientX - startX;
                      const timeDelta = (deltaX / timelineTrackRef.current!.offsetWidth) * totalDuration;
                      handleTrim(seg.id, 'right', timeDelta);
                    };
                    const onUp = () => {
                      window.removeEventListener('mousemove', onMove);
                      window.removeEventListener('mouseup', onUp);
                    };
                    window.addEventListener('mousemove', onMove);
                    window.addEventListener('mouseup', onUp);
                  }}
                >
                  <div className="w-1 h-8 bg-blue-400/50 rounded-full" />
                </div>

                {/* Waveform Visualization (Mock) */}
                <div className="absolute bottom-4 left-4 right-4 h-12 flex items-end justify-center gap-1 opacity-20 pointer-events-none">
                  {Array.from({ length: 40 }).map((_, i) => (
                    <div 
                      key={i} 
                      className="w-full bg-white rounded-t-full" 
                      style={{ height: `${Math.random() * 80 + 20}%` }} 
                    />
                  ))}
                </div>

                <div className="relative z-10 flex flex-col gap-1 px-4 pointer-events-none">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold truncate text-white/90">TRACK {idx + 1}</span>
                    {seg.gain > 1 && <Sparkles size={8} className="text-pink-400" />}
                  </div>
                  <span className="text-[9px] font-mono text-white/40">{formatTime(seg.duration)}</span>
                </div>

                <button 
                  onClick={(e) => { e.stopPropagation(); handleDeleteSegment(seg.id); }}
                  className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/20 text-red-400/0 group-hover/seg:text-red-400 transition-all hover:bg-red-500/20 z-40"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>

          {/* Draggable Playhead */}
          <div 
            className="absolute top-0 bottom-0 w-[2px] bg-pink-500 z-50 pointer-events-none shadow-[0_0_15px_rgba(236,72,153,0.8)]"
            style={{ 
              left: `${(currentTime / totalDuration) * 100}%`,
              transition: isPlaying || isScrubbing ? 'none' : 'left 0.2s ease-out'
            }}
          >
            <div className="absolute -top-1 -left-2 w-4.5 h-4.5 bg-pink-500 rotate-45 border border-white/20 shadow-lg" />
            <div className="absolute top-2 -left-3 px-2 py-0.5 bg-pink-500 text-white text-[9px] font-mono rounded shadow-xl tracking-tighter">
              {formatTime(currentTime)}
            </div>
          </div>

          {/* Hover Cut Indicator Line */}
          {hoverTime !== null && !isScrubbing && (
            <div 
              className="absolute top-0 bottom-0 w-[1px] bg-blue-500/40 z-40 pointer-events-none"
              style={{ left: `${(hoverTime / totalDuration) * 100}%` }}
            >
              <div className="absolute top-0 -left-1 text-[8px] font-mono text-blue-400 bg-blue-950/80 px-1 rounded">
                SPLIT @ {formatTime(hoverTime)}
              </div>
            </div>
          )}
        </div>
      </footer>

      {/* Export Overlay */}
      <AnimatePresence>
        {isExporting && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xl flex flex-col items-center justify-center p-8 gap-8"
          >
            <div className="relative">
              <motion.div 
                animate={{ rotate: 360 }}
                transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
                className="w-48 h-48 rounded-full border-2 border-white/5 border-t-pink-500"
              />
              <div className="absolute inset-0 flex items-center justify-center">
                <Sparkles size={48} className="text-pink-400 animate-pulse" />
              </div>
            </div>
            
            <div className="text-center space-y-2">
              <h2 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-pink-400 to-blue-400 bg-clip-text text-transparent italic">
                Mixing Tracks
              </h2>
              <p className="text-zinc-500 font-mono text-xs uppercase tracking-widest">
                Merging {segments.length} segments in High Fidelity
              </p>
            </div>

            <div className="w-full max-w-sm h-1.5 bg-white/5 rounded-full overflow-hidden">
               <motion.div 
                 initial={{ width: 0 }}
                 animate={{ width: '100%' }}
                 transition={{ duration: 3 }}
                 className="h-full bg-pink-500" 
               />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
