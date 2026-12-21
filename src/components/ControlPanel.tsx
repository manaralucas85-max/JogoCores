import React, { useMemo, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Shuffle,
  LayoutGrid,
  StepForward,
  Volume2,
  VolumeX,
  Music,
  Mic,
  Video,
  Square,
  Download,
  Copy,
  Check,
  Maximize2,
  Palette,
  Users,
  SlidersHorizontal,
  Search,
  RefreshCw,
  Image as ImageIcon,
  Monitor,
  Smartphone,
} from 'lucide-react';
import { AVATAR_LIST, THEMES } from '../game/GameConfig';
import { SeoGenerator } from '../game/SeoGenerator';
import {
  AvatarId,
  ExecutionMode,
  GameSettings,
  GameSnapshot,
  StageFormat,
  ThemeId,
} from '../game/types';
import { RecordedClip, RecordingFormat } from '../game/VideoRecorder';

interface ControlPanelProps {
  snapshot: GameSnapshot;
  isRecording: boolean;
  recordElapsedSec: number;
  detectedFormat: RecordingFormat;
  lastClip: RecordedClip | null;
  recordError: string | null;
  autoRecordMatch: boolean;
  onToggleAutoRecordMatch: (next: boolean) => void;
  onStartMatch: (regenerate: boolean) => void;
  onTogglePause: () => void;
  onGenerateNewBoards: () => void;
  onReshuffle: () => void;
  onAdvanceManual: () => void;
  onReturnIntro: () => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onSetStageFormat: (format: StageFormat) => void;
  onSetPlayerName: (id: number, name: string) => void;
  onSetPlayerAvatar: (id: number, avatar: AvatarId) => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onEnterCleanRecordingView: () => void;
  onDownloadCoverPng: () => void;
}

type PanelTab = 'play' | 'players' | 'seo' | 'video';

export const ControlPanel: React.FC<ControlPanelProps> = ({
  snapshot,
  isRecording,
  recordElapsedSec,
  detectedFormat,
  lastClip,
  recordError,
  autoRecordMatch,
  onToggleAutoRecordMatch,
  onStartMatch,
  onTogglePause,
  onGenerateNewBoards,
  onReshuffle,
  onAdvanceManual,
  onReturnIntro,
  onUpdateSettings,
  onSetStageFormat,
  onSetPlayerName,
  onSetPlayerAvatar,
  onStartRecording,
  onStopRecording,
  onEnterCleanRecordingView,
  onDownloadCoverPng,
}) => {
  const [tab, setTab] = useState<PanelTab>('play');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [seoVariant, setSeoVariant] = useState(0);

  const { settings, phase, paused } = snapshot;
  const isActive = phase !== 'INTRO' && phase !== 'VICTORY';
  const isSquare = settings.stageFormat === 'instagram2p';

  const seoPack = useMemo(
    () => SeoGenerator.generate(snapshot, seoVariant),
    [snapshot, seoVariant]
  );

  const copyText = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 1700);
  };

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = Math.floor(sec % 60);
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const formatMb = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

  const ffmpegCmd = lastClip
    ? `ffmpeg -i "${lastClip.filename}" -c:v libx264 -pix_fmt yuv420p -c:a aac "${lastClip.filename.replace('.webm', '.mp4')}"`
    : '';

  const modes: Array<{ id: ExecutionMode; label: string }> = [
    { id: 'auto', label: 'Automático' },
    { id: 'demo', label: 'Demo' },
    { id: 'manual', label: 'Manual' },
    { id: 'recording', label: 'Gravação' },
  ];

  const handleModeClick = (mode: ExecutionMode) => {
    onUpdateSettings({ mode });
    if (mode === 'recording') {
      onEnterCleanRecordingView();
    } else if (mode === 'demo' && (phase === 'INTRO' || phase === 'VICTORY')) {
      onStartMatch(true);
    }
  };

  const CopyField: React.FC<{
    fieldKey: string;
    label: string;
    value: string;
    counter?: string;
    multiline?: boolean;
  }> = ({ fieldKey, label, value, counter, multiline }) => (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-bold text-slate-300">{label}</span>
        <div className="flex items-center gap-2">
          {counter && <span className="font-mono tabular-nums text-[11px] text-slate-400">{counter}</span>}
          <button
            type="button"
            onClick={() => copyText(fieldKey, value)}
            className="flex items-center gap-1 px-2 py-1 rounded bg-[#263042] hover:bg-[#313e54] text-[11px] font-bold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            {copiedKey === fieldKey ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            {copiedKey === fieldKey ? 'Copiado' : 'Copiar'}
          </button>
        </div>
      </div>
      {multiline ? (
        <textarea
          readOnly
          value={value}
          rows={4}
          className="w-full px-3 py-2 rounded-lg bg-[#121722] border border-slate-700/70 text-[12px] text-slate-200 leading-relaxed resize-none focus:outline-none focus:border-amber-400 studio-scroll"
        />
      ) : (
        <input
          type="text"
          readOnly
          value={value}
          className="w-full px-3 py-2 rounded-lg bg-[#121722] border border-slate-700/70 text-[12px] font-semibold text-slate-100 focus:outline-none focus:border-amber-400"
        />
      )}
    </div>
  );

  return (
    <aside className="w-full lg:w-[372px] xl:w-[404px] shrink-0 bg-[#1B2230] border-t lg:border-t-0 lg:border-l border-slate-700/60 flex flex-col max-h-[48vh] lg:max-h-none lg:h-full overflow-hidden">
      {/* Compact 4-tab selector */}
      <div className="px-4 pt-3.5 pb-3 border-b border-slate-700/50">
        <div className="grid grid-cols-4 gap-1 p-1 bg-[#121722] rounded-lg">
          <button
            type="button"
            onClick={() => setTab('play')}
            className={`flex items-center justify-center gap-1 py-2 text-[11px] font-bold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'play' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Partida
          </button>
          <button
            type="button"
            onClick={() => setTab('players')}
            className={`flex items-center justify-center gap-1 py-2 text-[11px] font-bold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'players' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Jogad.
          </button>
          <button
            type="button"
            onClick={() => setTab('seo')}
            className={`flex items-center justify-center gap-1 py-2 text-[11px] font-bold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'seo' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            SEO
          </button>
          <button
            type="button"
            onClick={() => setTab('video')}
            className={`flex items-center justify-center gap-1 py-2 text-[11px] font-bold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'video' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Video className="w-3.5 h-3.5" />
            Vídeo
          </button>
        </div>
      </div>

      {/* Scrollable tab body */}
      <div className="flex-1 overflow-y-auto studio-scroll px-4 py-4 space-y-5">
        {tab === 'play' && (
          <>
            {/* Format Switcher: YouTube 16:9 (4P) vs Instagram 1:1 (2P) */}
            <section className="space-y-2">
              <div className="text-xs font-bold text-slate-300">Formato e modo de batalha</div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() => onSetStageFormat('youtube4p')}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                    !isSquare
                      ? 'bg-[#283347] border-amber-400 text-white'
                      : 'bg-[#121722] border-slate-700/60 text-slate-400 hover:text-white'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5 shrink-0" />
                  16:9 · 4 Jogadores
                </button>
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() => onSetStageFormat('instagram2p')}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                    isSquare
                      ? 'bg-[#283347] border-amber-400 text-white'
                      : 'bg-[#121722] border-slate-700/60 text-slate-400 hover:text-white'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5 shrink-0" />
                  1:1 · Duelo (2)
                </button>
              </div>
            </section>

            <hr className="border-slate-700/50" />

            {/* Primary playback actions */}
            <section className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onStartMatch(phase === 'VICTORY')}
                  className="col-span-2 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-extrabold text-sm transition-all cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {phase === 'INTRO' ? 'Iniciar Partida' : phase === 'VICTORY' ? 'Nova Partida' : 'Reiniciar Partida'}
                </button>

                <button
                  type="button"
                  onClick={onTogglePause}
                  disabled={!isActive}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#263042] hover:bg-[#313e54] disabled:opacity-40 disabled:cursor-not-allowed text-slate-100 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  {paused ? 'Continuar' : 'Pausar'}
                </button>

                <button
                  type="button"
                  onClick={onAdvanceManual}
                  disabled={phase === 'VICTORY'}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  <StepForward className="w-3.5 h-3.5" />
                  Próxima Carta
                </button>

                <button
                  type="button"
                  onClick={onGenerateNewBoards}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#263042] hover:bg-[#313e54] text-slate-100 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Novos Tabuleiros
                </button>

                <button
                  type="button"
                  onClick={onReshuffle}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#263042] hover:bg-[#313e54] text-slate-100 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Embaralhar
                </button>
              </div>
              {phase !== 'INTRO' && (
                <button
                  type="button"
                  onClick={onReturnIntro}
                  className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:text-white hover:bg-[#263042]/60 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Voltar para tela inicial
                </button>
              )}
            </section>

            <hr className="border-slate-700/50" />

            {/* Execution mode */}
            <section className="space-y-2">
              <div className="text-xs font-bold text-slate-300">Modo de execução</div>
              <div className="grid grid-cols-4 gap-1 p-1 bg-[#121722] rounded-lg">
                {modes.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleModeClick(m.id)}
                    className={`py-2 px-1 text-[11px] font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      settings.mode === m.id
                        ? 'bg-slate-200 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </section>

            <hr className="border-slate-700/50" />

            {/* Timing sliders */}
            <section className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-300">Velocidade da animação</span>
                  <span className="font-mono tabular-nums text-amber-400 font-bold">
                    {settings.animationSpeed.toFixed(1)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={2.0}
                  step={0.1}
                  value={settings.animationSpeed}
                  onChange={(e) => onUpdateSettings({ animationSpeed: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-300">Tempo de revelação</span>
                  <span className="font-mono tabular-nums text-amber-400 font-bold">
                    {(settings.revealDurationMs / 1000).toFixed(1)}s
                  </span>
                </div>
                <input
                  type="range"
                  min={1000}
                  max={4500}
                  step={100}
                  value={settings.revealDurationMs}
                  onChange={(e) => onUpdateSettings({ revealDurationMs: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-300">Duração da rodada</span>
                  <span className="font-mono tabular-nums text-amber-400 font-bold">
                    {(settings.roundDurationMs / 1000).toFixed(1)}s
                  </span>
                </div>
                <input
                  type="range"
                  min={1400}
                  max={5500}
                  step={100}
                  value={settings.roundDurationMs}
                  onChange={(e) => onUpdateSettings({ roundDurationMs: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>
            </section>

            <hr className="border-slate-700/50" />

            {/* Audio Controls */}
            <section className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-300">Áudio e narração</span>
                <span className="font-mono tabular-nums text-slate-400">
                  {Math.round(settings.volume * 100)}%
                </span>
              </div>

              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.volume}
                onChange={(e) => onUpdateSettings({ volume: Number(e.target.value) })}
                className="w-full studio-slider"
              />

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    settings.soundEnabled
                      ? 'bg-emerald-600/25 text-emerald-300 border border-emerald-500/40'
                      : 'bg-[#121722] text-slate-400 border border-slate-700/60'
                  }`}
                >
                  {settings.soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  Efeitos
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ musicEnabled: !settings.musicEnabled })}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    settings.musicEnabled
                      ? 'bg-emerald-600/25 text-emerald-300 border border-emerald-500/40'
                      : 'bg-[#121722] text-slate-400 border border-slate-700/60'
                  }`}
                >
                  <Music className="w-3.5 h-3.5" />
                  Música
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ narrationEnabled: !settings.narrationEnabled })}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    settings.narrationEnabled
                      ? 'bg-emerald-600/25 text-emerald-300 border border-emerald-500/40'
                      : 'bg-[#121722] text-slate-400 border border-slate-700/60'
                  }`}
                >
                  <Mic className="w-3.5 h-3.5" />
                  Voz
                </button>
              </div>
            </section>

            <hr className="border-slate-700/50" />

            {/* Visual Theme */}
            <section className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                <Palette className="w-3.5 h-3.5 text-amber-400" />
                Tema visual do estúdio
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {(Object.keys(THEMES) as ThemeId[]).map((tid) => {
                  const t = THEMES[tid];
                  const active = settings.theme === tid;
                  return (
                    <button
                      key={tid}
                      type="button"
                      onClick={() => onUpdateSettings({ theme: tid })}
                      className={`flex items-center justify-between px-3 py-2.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#283347] border-amber-400 text-white'
                          : 'bg-[#121722] border-slate-700/50 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <span>{t.name}</span>
                      <span className="flex items-center gap-1">
                        <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: t.bgTop }} />
                        <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: t.woodMid }} />
                        <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: t.accent }} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {tab === 'players' && (
          <section className="space-y-3">
            <p className="text-xs text-slate-400 leading-relaxed">
              {isSquare
                ? 'Modo Duelo Quadrado (Instagram 1:1): dois participantes disputando simultaneamente.'
                : 'Modo Batalha Completa (YouTube 16:9): quatro participantes disputando simultaneamente.'}
            </p>
            {snapshot.players.map((p) => (
              <div
                key={p.id}
                className="p-3 rounded-xl bg-[#121722] border border-slate-700/60 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-300 flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: p.themeColor }} />
                    Jogador {p.id + 1}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-amber-400 font-bold">
                    {p.progress}/5 estrelas
                  </span>
                </div>

                <input
                  type="text"
                  maxLength={14}
                  value={p.name}
                  onChange={(e) => onSetPlayerName(p.id, e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#1B2230] border border-slate-700 text-sm font-bold text-white focus:outline-none focus:border-amber-400"
                  aria-label={`Nome do Jogador ${p.id + 1}`}
                />

                <div className="grid grid-cols-4 gap-1.5">
                  {AVATAR_LIST.map((av) => (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => onSetPlayerAvatar(p.id, av.id)}
                      className={`flex flex-col items-center justify-center py-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                        p.avatar === av.id
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-[#1B2230] border-slate-700/50 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span className="text-base leading-none mb-0.5">{av.emoji}</span>
                      <span className="leading-tight truncate max-w-full px-0.5">{av.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </section>
        )}

        {tab === 'seo' && (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs text-slate-300 font-bold">
                Pacote SEO pronto ({isSquare ? 'Instagram 1:1' : 'YouTube 16:9'})
              </div>
              <button
                type="button"
                onClick={() => setSeoVariant((v) => v + 1)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3 h-3" />
                Nova variação
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              {seoPack.checks.map((c) => (
                <div
                  key={c.label}
                  className="p-2 rounded-lg bg-[#121722] border border-slate-700/50 flex flex-col gap-0.5"
                >
                  <span className={`font-bold ${c.ok ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {c.ok ? '✓' : '•'} {c.detail}
                  </span>
                  <span className="text-slate-400 leading-tight">{c.label}</span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={onDownloadCoverPng}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <ImageIcon className="w-4 h-4" />
              Baixar Capa / Thumbnail PNG ({isSquare ? '1080×1080' : '1920×1080'})
            </button>

            <hr className="border-slate-700/50" />

            <CopyField
              fieldKey="ytTitle"
              label="Título YouTube Kids"
              value={seoPack.youtubeTitle}
              counter={`${seoPack.youtubeTitle.length}/60`}
            />

            <CopyField
              fieldKey="ytDesc"
              label="Descrição YouTube"
              value={seoPack.youtubeDescription}
              multiline
            />

            <CopyField
              fieldKey="ytTags"
              label="Tags YouTube"
              value={seoPack.youtubeTags}
              counter={`${seoPack.youtubeTags.length}/500`}
              multiline
            />

            <hr className="border-slate-700/50" />

            <CopyField
              fieldKey="igCaption"
              label="Legenda Instagram"
              value={seoPack.instagramCaption}
              multiline
            />

            <CopyField
              fieldKey="igHash"
              label="Hashtags Instagram"
              value={seoPack.instagramHashtags}
              multiline
            />

            <CopyField
              fieldKey="altText"
              label="Texto alternativo (acessibilidade)"
              value={seoPack.altText}
            />

            <CopyField
              fieldKey="slug"
              label="Nome de arquivo SEO"
              value={seoPack.filenameSlug}
            />
          </section>
        )}

        {tab === 'video' && (
          <section className="space-y-4">
            <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Resolução de captura</span>
                <span className="font-mono tabular-nums font-bold text-white">
                  {isSquare ? '1080 × 1080 (1:1)' : '1920 × 1080 (16:9)'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Formato nativo</span>
                <span className="font-bold text-emerald-400">{detectedFormat.label}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Cursor e painel</span>
                <span className="font-bold text-slate-200">Excluídos do vídeo</span>
              </div>
            </div>

            <hr className="border-slate-700/50" />

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-300">Taxa de quadros</div>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#121722] rounded-lg">
                {([30, 60] as const).map((fps) => (
                  <button
                    key={fps}
                    type="button"
                    onClick={() => onUpdateSettings({ fps })}
                    disabled={isRecording}
                    className={`py-2 text-xs font-bold rounded-md transition-colors cursor-pointer disabled:opacity-50 ${
                      settings.fps === fps
                        ? 'bg-slate-200 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {fps} FPS
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 py-2 cursor-pointer">
              <span className="text-xs font-bold text-slate-300">
                Iniciar e encerrar partida automaticamente ao gravar
              </span>
              <input
                type="checkbox"
                checked={autoRecordMatch}
                onChange={(e) => onToggleAutoRecordMatch(e.target.checked)}
                className="w-4 h-4 accent-amber-500 cursor-pointer shrink-0"
              />
            </label>

            {!isRecording ? (
              <button
                type="button"
                onClick={onStartRecording}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <Video className="w-4 h-4" />
                {isSquare ? 'Gravar Duelo 1:1 (1080×1080)' : 'Gravar Vídeo 1080p (16:9)'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onStopRecording}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-rose-700 hover:bg-rose-600 text-white font-extrabold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <Square className="w-4 h-4 fill-current" />
                Parar Gravação ({formatTimer(recordElapsedSec)})
              </button>
            )}

            <button
              type="button"
              onClick={onEnterCleanRecordingView}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#263042] hover:bg-[#313e54] text-slate-100 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Abrir Modo Gravação (Tela Limpa)
            </button>

            {recordError && (
              <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
                {recordError}
              </div>
            )}

            {lastClip && (
              <div className="p-3 rounded-xl bg-[#121722] border border-slate-700/60 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-emerald-400">Vídeo pronto</span>
                  <span className="font-mono tabular-nums text-slate-400">
                    {formatTimer(lastClip.durationSec)} · {formatMb(lastClip.sizeBytes)}
                  </span>
                </div>

                <a
                  href={lastClip.url}
                  download={lastClip.filename}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Baixar {lastClip.extension.toUpperCase()} ({lastClip.filename.slice(-16)})
                </a>

                {lastClip.extension === 'webm' && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Exportado em WebM nativo. Para converter para MP4:
                    </p>
                    <button
                      type="button"
                      onClick={() => copyText('ffmpeg', ffmpegCmd)}
                      className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md bg-[#1B2230] hover:bg-[#263042] text-[11px] font-bold text-slate-200 transition-colors cursor-pointer"
                    >
                      {copiedKey === 'ffmpeg' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedKey === 'ffmpeg' ? 'Comando FFmpeg copiado' : 'Copiar comando FFmpeg → MP4'}
                    </button>
                  </div>
                )}
              </div>
            )}

            <p className="text-[11px] text-slate-500 leading-relaxed">
              Todos os efeitos sonoros e música de fundo são gravados diretamente no arquivo. A narração por voz do navegador toca apenas nos alto-falantes.
            </p>
          </section>
        )}
      </div>

      {/* Footer status summary */}
      <div className="px-4 py-2.5 border-t border-slate-700/50 text-[11px] text-slate-400 flex items-center justify-between gap-2">
        <span className="font-mono tabular-nums">
          Rodada {String(snapshot.round).padStart(2, '0')} · {snapshot.remainingCards}/{snapshot.totalCards} cartas
        </span>
        <span className="truncate font-bold text-slate-300">
          {snapshot.phase === 'INTRO' && 'Tela inicial'}
          {snapshot.phase === 'SHUFFLING' && 'Embaralhando'}
          {snapshot.phase === 'IDLE_READY' && 'Pronto'}
          {snapshot.phase === 'DRAWING' && 'Retirando carta'}
          {snapshot.phase === 'REVEALING' && 'Carta revelada'}
          {snapshot.phase === 'CHECKING' && 'Conferindo'}
          {snapshot.phase === 'WAIT_NEXT' && 'Próxima rodada'}
          {snapshot.phase === 'VICTORY' && (snapshot.isTie ? 'Empate' : 'Vitória')}
        </span>
      </div>
    </aside>
  );
};
