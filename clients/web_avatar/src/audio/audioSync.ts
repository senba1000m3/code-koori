export type AudioLevelListener = (level: number) => void;

/**
 * 預留給後續 TTS 的 Web Audio 音量分析器。
 * 第一版不會自行建立音訊來源或啟動對嘴。
 */
export class AudioLevelMonitor {
  private frameId: number | null = null;
  private readonly analyser: AnalyserNode;
  private readonly samples: Uint8Array<ArrayBuffer>;

  constructor(
    private readonly context: AudioContext,
    source: AudioNode,
    private readonly onLevel: AudioLevelListener,
  ) {
    this.analyser = context.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.65;
    this.samples = new Uint8Array(this.analyser.frequencyBinCount);
    source.connect(this.analyser);
  }

  start(): void {
    if (this.frameId !== null) return;
    const sample = () => {
      this.analyser.getByteTimeDomainData(this.samples);
      let energy = 0;
      for (const value of this.samples) {
        const normalized = (value - 128) / 128;
        energy += normalized * normalized;
      }
      const rms = Math.sqrt(energy / this.samples.length);
      this.onLevel(Math.min(1, Math.max(0, rms * 4)));
      this.frameId = requestAnimationFrame(sample);
    };
    sample();
  }

  stop(): void {
    if (this.frameId !== null) cancelAnimationFrame(this.frameId);
    this.frameId = null;
    this.onLevel(0);
    this.analyser.disconnect();
  }

  get audioContext(): AudioContext {
    return this.context;
  }
}
