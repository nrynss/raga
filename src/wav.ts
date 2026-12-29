/** Writes sound as a WAV file: 16 bits a sample, and as many channels as it is given. */
export function wavOf(channels: readonly Float32Array[], sampleRate: number): ArrayBuffer {
  const frames = channels[0]?.length ?? 0;
  const frameBytes = channels.length * 2;
  const file = new ArrayBuffer(44 + frames * frameBytes);
  const view = new DataView(file);
  const text = (at: number, letters: string): void => {
    for (let i = 0; i < letters.length; i++) view.setUint8(at + i, letters.charCodeAt(i));
  };
  text(0, "RIFF");
  view.setUint32(4, file.byteLength - 8, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels.length, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * frameBytes, true);
  view.setUint16(32, frameBytes, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, frames * frameBytes, true);
  channels.forEach((samples, c) => {
    for (let i = 0; i < frames; i++) view.setInt16(44 + i * frameBytes + c * 2, Math.round(Math.max(-1, Math.min(1, samples[i]!)) * 32767), true);
  });
  return file;
}

export const wavOfBuffer = (buffer: AudioBuffer): ArrayBuffer =>
  wavOf(Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c)), buffer.sampleRate);
