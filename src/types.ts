export interface Recording {
  id: string;
  url: string;
  name: string;
  type: 'video' | 'audio';
  duration: number;
  timestamp: number;
  blob: Blob;
}

export type RecordingMode = 'screen' | 'tab' | 'audio';

export interface RecorderState {
  isRecording: boolean;
  isPaused: boolean;
  duration: number;
  mode: RecordingMode | null;
}
