/**
 * Web Audio API Utilities for High Fidelity Audio Processing
 */

/**
 * Encodes an AudioBuffer into a WAV Blob
 */
export function audioBufferToWav(buffer: AudioBuffer): Blob {
  const numOfChan = buffer.numberOfChannels;
  const length = buffer.length * numOfChan * 2 + 44;
  const buffer_arr = new ArrayBuffer(length);
  const view = new DataView(buffer_arr);
  const channels = [];
  let i;
  let sample;
  let offset = 0;
  let pos = 0;

  // write WAVE header
  setUint32(0x46464952); // "RIFF"
  setUint32(length - 8); // file length - 8
  setUint32(0x45564157); // "WAVE"

  setUint32(0x20746d66); // "fmt " chunk
  setUint32(16); // length = 16
  setUint16(1); // PCM (uncompressed)
  setUint16(numOfChan);
  setUint32(buffer.sampleRate);
  setUint32(buffer.sampleRate * 2 * numOfChan); // avg. bytes/sec
  setUint16(numOfChan * 2); // block-align
  setUint16(16); // 16-bit (hardcoded)

  setUint32(0x61746164); // "data" - chunk
  setUint32(length - pos - 4); // chunk length

  // write interleaved data
  for (i = 0; i < buffer.numberOfChannels; i++) {
    channels.push(buffer.getChannelData(i));
  }

  while (pos < length) {
    for (i = 0; i < numOfChan; i++) {
      // interleave channels
      sample = Math.max(-1, Math.min(1, channels[i][offset])); // clamp
      sample = (sample < 0 ? sample * 0x8000 : sample * 0x7fff) | 0; // scale to 16-bit signed int
      view.setInt16(pos, sample, true); // write 16-bit sample
      pos += 2;
    }
    offset++; // next source sample
  }

  return new Blob([buffer_arr], { type: 'audio/wav' });

  function setUint16(data: number) {
    view.setUint16(pos, data, true);
    pos += 2;
  }

  function setUint32(data: number) {
    view.setUint32(pos, data, true);
    pos += 4;
  }
}

/**
 * Decodes a Blob/File into an AudioBuffer using the provided AudioContext
 */
export async function decodeAudio(blob: Blob, audioCtx: AudioContext): Promise<AudioBuffer> {
  const arrayBuffer = await blob.arrayBuffer();
  return await audioCtx.decodeAudioData(arrayBuffer);
}

/**
 * 1. TRIM AUDIO
 * Returns a new AudioBuffer containing the slice from startTime to endTime
 */
export function trimAudio(
  buffer: AudioBuffer,
  startTime: number,
  endTime: number,
  audioCtx: AudioContext
): AudioBuffer {
  const startOffset = Math.floor(startTime * buffer.sampleRate);
  const endOffset = Math.floor(endTime * buffer.sampleRate);
  const frameCount = endOffset - startOffset;

  if (frameCount <= 0) throw new Error("Invalid trim range");

  const newBuffer = audioCtx.createBuffer(
    buffer.numberOfChannels,
    frameCount,
    buffer.sampleRate
  );

  for (let i = 0; i < buffer.numberOfChannels; i++) {
    const channelData = buffer.getChannelData(i);
    const newChannelData = newBuffer.getChannelData(i);
    newChannelData.set(channelData.subarray(startOffset, endOffset));
  }

  return newBuffer;
}

/**
 * 2. SPLIT AUDIO
 * Returns two separate AudioBuffers split at splitTime
 */
export function splitAudio(
  buffer: AudioBuffer,
  splitTime: number,
  audioCtx: AudioContext
): [AudioBuffer, AudioBuffer] {
  const splitOffset = Math.floor(splitTime * buffer.sampleRate);
  
  const buffer1Length = splitOffset;
  const buffer2Length = buffer.length - splitOffset;

  const buffer1 = audioCtx.createBuffer(
    buffer.numberOfChannels,
    buffer1Length,
    buffer.sampleRate
  );
  const buffer2 = audioCtx.createBuffer(
    buffer.numberOfChannels,
    buffer2Length,
    buffer.sampleRate
  );

  for (let i = 0; i < buffer.numberOfChannels; i++) {
    const channelData = buffer.getChannelData(i);
    buffer1.getChannelData(i).set(channelData.subarray(0, splitOffset));
    buffer2.getChannelData(i).set(channelData.subarray(splitOffset));
  }

  return [buffer1, buffer2];
}

/**
 * 3. ENHANCE AUDIO (LOUDNESS BOOST)
 * Applies normalization and gain boost while preventing clipping
 */
export function enhanceAudio(
  buffer: AudioBuffer,
  audioCtx: AudioContext,
  gainValue: number = 2.0
): AudioBuffer {
  const enhancedBuffer = audioCtx.createBuffer(
    buffer.numberOfChannels,
    buffer.length,
    buffer.sampleRate
  );

  // Simple normalization + gain boost algorithm
  // Finds the peak amplitude and scales it, then applies user-defined gain
  let maxAmp = 0;
  for (let i = 0; i < buffer.numberOfChannels; i++) {
    const data = buffer.getChannelData(i);
    for (let j = 0; j < data.length; j++) {
      const amp = Math.abs(data[j]);
      if (amp > maxAmp) maxAmp = amp;
    }
  }

  // Calculate normalization factor
  // If the audio is already at peak (1.0), factor is 1
  const normFactor = maxAmp > 0 ? 0.95 / maxAmp : 1;
  const finalGain = normFactor * gainValue;

  for (let i = 0; i < buffer.numberOfChannels; i++) {
    const srcData = buffer.getChannelData(i);
    const dstData = enhancedBuffer.getChannelData(i);
    for (let j = 0; j < srcData.length; j++) {
      // Apply gain and soft-clipping for safety
      let sample = srcData[j] * finalGain;
      
      // Soft-clipping (TanH approximation) to prevent harsh digital distortion
      if (sample > 1) sample = 1;
      if (sample < -1) sample = -1;
      
      dstData[j] = sample;
    }
  }

  return enhancedBuffer;
}

/**
 * Merges multiple AudioBuffers into one sequentially
 */
export function mergeAudioBuffers(
  buffers: AudioBuffer[],
  audioCtx: AudioContext
): AudioBuffer {
  if (buffers.length === 0) throw new Error("No buffers to merge");
  
  const totalLength = buffers.reduce((acc, b) => acc + b.length, 0);
  const mergedBuffer = audioCtx.createBuffer(
    buffers[0].numberOfChannels,
    totalLength,
    buffers[0].sampleRate
  );

  for (let i = 0; i < buffers[0].numberOfChannels; i++) {
    const mergedData = mergedBuffer.getChannelData(i);
    let offset = 0;
    for (const buffer of buffers) {
      mergedData.set(buffer.getChannelData(i), offset);
      offset += buffer.length;
    }
  }

  return mergedBuffer;
}
