import { useState, useRef, useEffect, useCallback } from 'react';
import { Recording, RecordingMode, RecorderState } from './types';

export function useRecorder() {
  const [state, setState] = useState<RecorderState>({
    isRecording: false,
    isPaused: false,
    duration: 0,
    mode: null,
  });
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const activeStreamRef = useRef<MediaStream | null>(null);

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startTimer = () => {
    stopTimer();
    timerRef.current = setInterval(() => {
      setState(prev => ({ ...prev, duration: prev.duration + 1 }));
    }, 1000);
  };

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && state.isRecording) {
      mediaRecorderRef.current.stop();
      if (activeStreamRef.current) {
        activeStreamRef.current.getTracks().forEach(track => track.stop());
      }
      activeStreamRef.current = null;
      stopTimer();
    }
  }, [state.isRecording]);

  const startRecording = async (mode: RecordingMode, options: { includeMic?: boolean, includeSystemAudio?: boolean } = {}) => {
    try {
      setError(null);
      let stream: MediaStream;

      if (mode === 'audio') {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } else {
        // mode === 'screen' or 'tab'
        // Request specific screen via getDisplayMedia
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: options.includeSystemAudio ?? true, // System audio option
        });

        // If user wants microphone, we need to merge
        if (options.includeMic) {
          try {
            const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const audioContext = new AudioContext();
            const dest = audioContext.createMediaStreamDestination();
            
            // Connect screen audio (system) if present
            if (stream.getAudioTracks().length > 0) {
              audioContext.createMediaStreamSource(stream).connect(dest);
            }
            // Connect microphone audio
            audioContext.createMediaStreamSource(micStream).connect(dest);
            
            const combinedTracks = [
              ...stream.getVideoTracks(),
              ...dest.stream.getAudioTracks()
            ];
            stream = new MediaStream(combinedTracks);
          } catch (e) {
            console.warn("Mic access denied or unavailable, proceeding with screen audio only.", e);
          }
        } else {
          // If NOT including mic, ensure only system audio is present
          // (getDisplayMedia already handled this via the audio: options.includeSystemAudio flag)
        }
      }

      activeStreamRef.current = stream;
      
      const mimeType = mode === 'audio' ? 'audio/webm' : 'video/webm;codecs=vp9,opus';
      const recorder = new MediaRecorder(stream, { mimeType });
      
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const name = `${mode.charAt(0).toUpperCase() + mode.slice(1)} Recording ${new Date().toLocaleTimeString()}`;
        
        const newRecording: Recording = {
          id: crypto.randomUUID(),
          url,
          name,
          type: mode === 'audio' ? 'audio' : 'video',
          duration: state.duration,
          timestamp: Date.now(),
          blob,
        };

        setRecordings(prev => [newRecording, ...prev]);
        setState({ isRecording: false, isPaused: false, duration: 0, mode: null });
      };

      // Handle stream end (e.g. user clicks browser "Stop sharing" button)
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        stopRecording();
      });

      recorder.start(1000); // Collect data every second
      startTimer();
      setState({ isRecording: true, isPaused: false, duration: 0, mode });

    } catch (err) {
      console.error(err);
      
      if (err instanceof Error && err.name === 'NotAllowedError') {
        // User cancelled or denied permission - handle silently as requested
        setState({ isRecording: false, isPaused: false, duration: 0, mode: null });
        return;
      }

      let message = 'Failed to start recording';
      
      if (err instanceof Error) {
        if (err.name === 'NotFoundError') {
          message = 'No recording device found.';
        } else {
          message = err.message;
        }
      }
      
      setError(message);
      setState({ isRecording: false, isPaused: false, duration: 0, mode: null });
    }
  };

  const pauseRecording = () => {
    if (mediaRecorderRef.current && state.isRecording && !state.isPaused) {
      mediaRecorderRef.current.pause();
      stopTimer();
      setState(prev => ({ ...prev, isPaused: true }));
    }
  };

  const resumeRecording = () => {
    if (mediaRecorderRef.current && state.isRecording && state.isPaused) {
      mediaRecorderRef.current.resume();
      startTimer();
      setState(prev => ({ ...prev, isPaused: false }));
    }
  };

  const deleteRecording = (id: string) => {
    setRecordings(prev => {
      const recording = prev.find(r => r.id === id);
      if (recording) URL.revokeObjectURL(recording.url);
      return prev.filter(r => r.id !== id);
    });
  };

  const addRecording = (recording: Recording) => {
    setRecordings(prev => [recording, ...prev]);
  };

  return {
    state,
    recordings,
    error,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    deleteRecording,
    addRecording,
  };
}
