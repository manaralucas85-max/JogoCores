import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Monitor, PanelRightClose, PanelRightOpen, Play, Smartphone, Square, Video } from 'lucide-react';
import { ControlPanel } from './components/ControlPanel';
import { GameEngine } from './game/GameEngine';
import { DEFAULT_PLAYERS, DEFAULT_SETTINGS, STAGE_HEIGHT, STAGE_WIDTH } from './game/GameConfig';
import { SeoGenerator } from './game/SeoGenerator';
import { AvatarId, GameSettings, GameSnapshot, StageFormat } from './game/types';
import { RecordedClip, VideoRecorder } from './game/VideoRecorder';

function createInitialSnapshot(): GameSnapshot {
  return {
    phase: 'INTRO',
    paused: false,
    round: 0,
    remainingCards: 25,
    totalCards: 25,
    players: DEFAULT_PLAYERS.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      progress: 0,
      themeColor: p.themeColor,
      lastRoundMatched: false,
      board: [],
    })),
    currentCard: null,
    history: [],
    winners: [],
    isTie: false,
    lastMatchedPlayerIds: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const recorderRef = useRef<VideoRecorder>(new VideoRecorder());
  const victoryStopTimeoutRef = useRef<number | null>(null);

  const [snapshot, setSnapshot] = useState<GameSnapshot>(() => createInitialSnapshot());
  const [panelOpen, setPanelOpen] = useState(true);
  const [cleanMode, setCleanMode] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordElapsedSec, setRecordElapsedSec] = useState(0);
  const [lastClip, setLastClip] = useState<RecordedClip | null>(null);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [autoRecordMatch, setAutoRecordMatch] = useState(true);

  const detectedFormat = useMemo(() => VideoRecorder.detectSupportedFormat(), []);
  const isSquare = snapshot.settings.stageFormat === 'instagram2p';

  // Dynamic canonical link for SEO best practices
  useEffect(() => {
    try {
      const canonicalUrl = window.location.origin + window.location.pathname;
      let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'canonical';
        document.head.appendChild(link);
      }
      link.href = canonicalUrl;
    } catch {
      // ignore in restricted environments
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GameEngine(canvas);
    engineRef.current = engine;

    const unsubscribe = engine.subscribe((snap) => {
      setSnapshot(snap);
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        engine.startLoop();
      });
    } else {
      engine.startLoop();
    }

    return () => {
      if (victoryStopTimeoutRef.current !== null) {
        window.clearTimeout(victoryStopTimeoutRef.current);
      }
      unsubscribe();
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (lastClip) URL.revokeObjectURL(lastClip.url);
    };
  }, [lastClip]);

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordElapsedSec(recorderRef.current.getElapsedSeconds());
    }, 200);
    return () => window.clearInterval(id);
  }, [isRecording]);

  const handleStopRecording = useCallback(async () => {
    if (victoryStopTimeoutRef.current !== null) {
      window.clearTimeout(victoryStopTimeoutRef.current);
      victoryStopTimeoutRef.current = null;
    }
    if (!recorderRef.current.isRecording()) return;
    try {
      const clip = await recorderRef.current.stop();
      setLastClip(clip);
      setIsRecording(false);
      setRecordElapsedSec(0);
      engineRef.current?.setRecordingFlag(false);
    } catch (err) {
      setIsRecording(false);
      engineRef.current?.setRecordingFlag(false);
      setRecordError(err instanceof Error ? err.message : 'Erro ao finalizar gravação.');
    }
  }, []);

  useEffect(() => {
    if (isRecording && autoRecordMatch && snapshot.phase === 'VICTORY') {
      if (victoryStopTimeoutRef.current === null) {
        victoryStopTimeoutRef.current = window.setTimeout(() => {
          handleStopRecording();
        }, 4200);
      }
    }
  }, [isRecording, autoRecordMatch, snapshot.phase, handleStopRecording]);

  const handleStartRecording = useCallback(() => {
    const canvas = canvasRef.current;
    const engine = engineRef.current;
    if (!canvas || !engine) return;

    setRecordError(null);
    try {
      const audioStream = engine.getAudioStream();
      const seo = SeoGenerator.generate(engine.getSnapshot(), 0);
      engine.setRecordingFlag(true);
      recorderRef.current.start(canvas, audioStream, engine.getSettings().fps, seo.filenameSlug);
      setIsRecording(true);
      setRecordElapsedSec(0);

      if (autoRecordMatch) {
        engine.updateSettings({ mode: 'auto' });
        engine.startMatch(true);
      }
    } catch (err) {
      engine.setRecordingFlag(false);
      setRecordError(err instanceof Error ? err.message : 'Não foi possível iniciar a gravação.');
    }
  }, [autoRecordMatch]);

  const handleDownloadCoverPng = useCallback(() => {
    const canvas = canvasRef.current;
    const engine = engineRef.current;
    if (!canvas || !engine) return;
    try {
      const seo = SeoGenerator.generate(engine.getSnapshot(), 0);
      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `capa-${seo.filenameSlug}.png`;
      a.click();
    } catch {
      // noop
    }
  }, []);

  const handleStartMatch = useCallback((regenerate: boolean) => {
    engineRef.current?.startMatch(regenerate);
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleGenerateNewBoards = useCallback(() => {
    engineRef.current?.generateNewBoards();
  }, []);

  const handleReshuffle = useCallback(() => {
    engineRef.current?.reshuffleDeck();
  }, []);

  const handleAdvanceManual = useCallback(() => {
    engineRef.current?.advanceManualRound();
  }, []);

  const handleReturnIntro = useCallback(() => {
    engineRef.current?.returnToIntro();
  }, []);

  const handleUpdateSettings = useCallback((partial: Partial<GameSettings>) => {
    engineRef.current?.updateSettings(partial);
  }, []);

  const handleSetStageFormat = useCallback((format: StageFormat) => {
    engineRef.current?.setStageFormat(format);
  }, []);

  const handleSetPlayerName = useCallback((id: number, name: string) => {
    engineRef.current?.setPlayerName(id, name);
  }, []);

  const handleSetPlayerAvatar = useCallback((id: number, avatar: AvatarId) => {
    engineRef.current?.setPlayerAvatar(id, avatar);
  }, []);

  const handleEnterCleanMode = useCallback(() => {
    setCleanMode(true);
  }, []);

  const handleExitCleanMode = useCallback(() => {
    setCleanMode(false);
    if (snapshot.settings.mode === 'recording') {
      engineRef.current?.updateSettings({ mode: 'auto' });
    }
  }, [snapshot.settings.mode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && cleanMode) {
        handleExitCleanMode();
      } else if (
        e.key === ' ' &&
        !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)
      ) {
        e.preventDefault();
        if (snapshot.phase === 'INTRO' || snapshot.phase === 'VICTORY') {
          handleStartMatch(snapshot.phase === 'VICTORY');
        } else {
          handleTogglePause();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cleanMode, snapshot.phase, handleExitCleanMode, handleStartMatch, handleTogglePause]);

  return (
    <div className="h-screen w-screen bg-[#141923] text-slate-100 flex flex-col overflow-hidden select-none">
      {/* Slim 3-zone top bar */}
      {!cleanMode && (
        <header className="h-14 shrink-0 px-5 border-b border-slate-700/60 bg-[#181F2C] flex items-center justify-between gap-6">
          <div className="font-display text-lg font-bold tracking-tight text-amber-400 whitespace-nowrap shrink-0">
            Batalha dos Números e Cores
          </div>

          <div className="hidden md:flex items-center gap-1 p-1 bg-[#121722] rounded-lg shrink-0">
            <button
              type="button"
              disabled={isRecording}
              onClick={() => handleSetStageFormat('youtube4p')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                !isSquare ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              YouTube 16:9 (4J)
            </button>
            <button
              type="button"
              disabled={isRecording}
              onClick={() => handleSetStageFormat('instagram2p')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                isSquare ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              Instagram 1:1 (2J)
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isRecording && (
              <button
                type="button"
                onClick={handleStopRecording}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Parar ({Math.floor(recordElapsedSec)}s)
              </button>
            )}
            <button
              type="button"
              onClick={() => setPanelOpen((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#263042] hover:bg-[#313e54] text-slate-100 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {panelOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
              {panelOpen ? 'Ocultar Painel' : 'Controles'}
            </button>
          </div>
        </header>
      )}

      {/* Main Workspace */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        <div
          className={`flex-1 min-w-0 min-h-0 flex items-center justify-center relative bg-[#0F141E] ${
            cleanMode ? 'p-0' : 'p-3 sm:p-4 lg:p-6'
          }`}
          onClick={() => {
            if (cleanMode && snapshot.phase === 'INTRO') {
              handleStartMatch(false);
            }
          }}
        >
          <div className="relative w-full h-full flex items-center justify-center">
            <canvas
              ref={canvasRef}
              width={STAGE_WIDTH}
              height={STAGE_HEIGHT}
              className={`max-w-full max-h-full block bg-sky-500 ${
                isSquare ? 'aspect-square' : 'aspect-video'
              } ${
                cleanMode ? 'cursor-none' : 'rounded-xl shadow-2xl ring-1 ring-white/10'
              }`}
              style={{ width: 'auto', height: 'auto' }}
            />

            {!cleanMode && !isRecording && snapshot.phase === 'INTRO' && (
              <button
                type="button"
                onClick={() => handleStartMatch(false)}
                className={`absolute ${
                  isSquare ? 'bottom-[4.5%]' : 'bottom-[10%]'
                } left-1/2 -translate-x-1/2 flex items-center gap-2.5 px-8 py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-display font-bold text-xl shadow-[0_8px_0_#b45309,0_14px_28px_rgba(0,0,0,0.35)] transition-all cursor-pointer whitespace-nowrap`}
              >
                <Play className="w-6 h-6 fill-current" />
                {isSquare ? 'Iniciar Duelo!' : 'Começar Batalha!'}
              </button>
            )}

            {!cleanMode && !isRecording && snapshot.phase === 'VICTORY' && (
              <button
                type="button"
                onClick={() => handleStartMatch(true)}
                className="absolute bottom-[2.5%] left-1/2 -translate-x-1/2 flex items-center gap-2.5 px-7 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-white font-display font-bold text-lg shadow-[0_6px_0_#065f46,0_12px_24px_rgba(0,0,0,0.35)] transition-all cursor-pointer whitespace-nowrap"
              >
                <Play className="w-5 h-5 fill-current" />
                Nova Partida
              </button>
            )}

            {cleanMode && (
              <div className="fixed top-3 right-3 z-50 opacity-0 hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center gap-2">
                {!isRecording ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleStartRecording();
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold shadow-lg cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5" />
                    Gravar
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleStopRecording();
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-bold shadow-lg cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    Parar
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleExitCleanMode();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-900/90 text-white text-xs font-bold shadow-lg cursor-pointer"
                >
                  Sair (ESC)
                </button>
              </div>
            )}
          </div>
        </div>

        {!cleanMode && panelOpen && (
          <ControlPanel
            snapshot={snapshot}
            isRecording={isRecording}
            recordElapsedSec={recordElapsedSec}
            detectedFormat={detectedFormat}
            lastClip={lastClip}
            recordError={recordError}
            autoRecordMatch={autoRecordMatch}
            onToggleAutoRecordMatch={setAutoRecordMatch}
            onStartMatch={handleStartMatch}
            onTogglePause={handleTogglePause}
            onGenerateNewBoards={handleGenerateNewBoards}
            onReshuffle={handleReshuffle}
            onAdvanceManual={handleAdvanceManual}
            onReturnIntro={handleReturnIntro}
            onUpdateSettings={handleUpdateSettings}
            onSetStageFormat={handleSetStageFormat}
            onSetPlayerName={handleSetPlayerName}
            onSetPlayerAvatar={handleSetPlayerAvatar}
            onStartRecording={handleStartRecording}
            onStopRecording={handleStopRecording}
            onEnterCleanRecordingView={handleEnterCleanMode}
            onDownloadCoverPng={handleDownloadCoverPng}
          />
        )}
      </main>
    </div>
  );
}
