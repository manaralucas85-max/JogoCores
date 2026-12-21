export interface RecordingFormat {
  mimeType: string;
  extension: 'mp4' | 'webm';
  label: string;
  isNativeMp4: boolean;
}

export interface RecordedClip {
  url: string;
  filename: string;
  mimeType: string;
  extension: 'mp4' | 'webm';
  durationSec: number;
  sizeBytes: number;
}

export class VideoRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private startedAt = 0;
  private activeFormat: RecordingFormat | null = null;
  private activeFilePrefix = 'batalha-numeros-cores-1080p';
  private recording = false;

  /**
   * Detects the highest-quality real MIME type supported natively by the browser.
   * Never fakes MP4 — falls back transparently to WebM when MP4 isn't supported.
   */
  public static detectSupportedFormat(): RecordingFormat {
    const candidates: RecordingFormat[] = [
      { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', extension: 'mp4', label: 'MP4 (H.264)', isNativeMp4: true },
      { mimeType: 'video/mp4', extension: 'mp4', label: 'MP4', isNativeMp4: true },
      { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm', label: 'WebM (VP9 + Opus)', isNativeMp4: false },
      { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm', label: 'WebM (VP8 + Opus)', isNativeMp4: false },
      { mimeType: 'video/webm', extension: 'webm', label: 'WebM', isNativeMp4: false },
    ];

    if (typeof MediaRecorder === 'undefined') {
      return candidates[4];
    }

    for (const c of candidates) {
      if (MediaRecorder.isTypeSupported(c.mimeType)) {
        return c;
      }
    }
    return candidates[4];
  }

  public isRecording(): boolean {
    return this.recording;
  }

  public getElapsedSeconds(): number {
    if (!this.recording) return 0;
    return Math.max(0, (performance.now() - this.startedAt) / 1000);
  }

  public start(
    canvas: HTMLCanvasElement,
    audioStream: MediaStream | null,
    fps: 30 | 60 = 60,
    filePrefix = 'batalha-numeros-cores-1080p'
  ): RecordingFormat {
    if (this.recording) {
      throw new Error('Gravação já está em andamento.');
    }
    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      throw new Error('Este navegador não suporta gravação de canvas via MediaRecorder.');
    }

    const format = VideoRecorder.detectSupportedFormat();
    const videoStream = canvas.captureStream(fps);
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

    if (audioStream) {
      for (const track of audioStream.getAudioTracks()) {
        tracks.push(track);
      }
    }

    const combined = new MediaStream(tracks);
    this.chunks = [];
    this.activeFormat = format;
    this.activeFilePrefix = filePrefix;

    const options: MediaRecorderOptions = {
      videoBitsPerSecond: fps === 60 ? 10_000_000 : 6_500_000,
    };
    if (MediaRecorder.isTypeSupported(format.mimeType)) {
      options.mimeType = format.mimeType;
    }

    this.mediaRecorder = new MediaRecorder(combined, options);
    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        this.chunks.push(event.data);
      }
    };

    this.mediaRecorder.start(250);
    this.startedAt = performance.now();
    this.recording = true;
    return format;
  }

  public stop(): Promise<RecordedClip> {
    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder || !this.recording || !this.activeFormat) {
        reject(new Error('Nenhuma gravação ativa.'));
        return;
      }

      const format = this.activeFormat;
      const prefix = this.activeFilePrefix || 'batalha-numeros-cores-1080p';
      const durationSec = Math.max(0.5, (performance.now() - this.startedAt) / 1000);
      const recorder = this.mediaRecorder;

      recorder.onstop = () => {
        const blob = new Blob(this.chunks, { type: format.mimeType });
        const url = URL.createObjectURL(blob);
        const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const filename = `${prefix}-${stamp}.${format.extension}`;
        this.chunks = [];
        this.recording = false;
        this.mediaRecorder = null;

        resolve({
          url,
          filename,
          mimeType: format.mimeType,
          extension: format.extension,
          durationSec,
          sizeBytes: blob.size,
        });
      };

      recorder.onerror = () => {
        this.recording = false;
        this.mediaRecorder = null;
        reject(new Error('Erro ao finalizar a gravação de vídeo.'));
      };

      recorder.stop();
    });
  }
}
