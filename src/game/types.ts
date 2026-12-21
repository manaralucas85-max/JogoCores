export type CardColorId = 'VERMELHO' | 'AZUL' | 'AMARELO' | 'VERDE' | 'ROXO';

export type AvatarId = 'bear' | 'bunny' | 'cat' | 'dino';

export type ThemeId = 'solar' | 'toyroom' | 'garden';

export type ExecutionMode = 'auto' | 'demo' | 'manual' | 'recording';

export type StageFormat = 'youtube4p' | 'instagram2p';

export type GamePhase =
  | 'INTRO'
  | 'SHUFFLING'
  | 'IDLE_READY'
  | 'DRAWING'
  | 'REVEALING'
  | 'CHECKING'
  | 'WAIT_NEXT'
  | 'VICTORY';

export type AvatarMood = 'waiting' | 'celebrating' | 'curious' | 'almost_winning' | 'victory';

export interface ColorDef {
  id: CardColorId;
  label: string;
  fill: string;
  fillLight: string;
  fillDark: string;
  border: string;
  shadow: string;
  textColor: string;
  textStroke: string;
  labelBg: string;
  labelColor: string;
  shape: 'circle' | 'diamond' | 'star' | 'triangle' | 'hex';
}

export interface Card {
  id: string;
  number: 1 | 2 | 3 | 4 | 5;
  color: CardColorId;
  drawn: boolean;
}

export interface BoardSlot {
  index: number;
  card: Card;
  marked: boolean;
  markAnim: number; // 0 -> 1 bounce progress
  justMatched: boolean;
  pulseTime: number;
}

export interface Player {
  id: number;
  name: string;
  avatar: AvatarId;
  themeColor: string;
  themeColorDark: string;
  themeColorLight: string;
  board: BoardSlot[];
  markedCards: string[];
  progress: number;
  mood: AvatarMood;
  moodTimer: number;
  lastRoundMatched: boolean;
  quadrant: { x: number; y: number; w: number; h: number };
}

export interface HistoryEntry {
  round: number;
  card: Card;
  matchedPlayerIds: number[];
}

export interface ThemeDef {
  id: ThemeId;
  name: string;
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  spotlightA: string;
  spotlightB: string;
  woodOuter: string;
  woodMid: string;
  woodInner: string;
  woodHighlight: string;
  boardBg: string;
  boardBorder: string;
  headerBg: string;
  headerBorder: string;
  deckBoxBg: string;
  deckBoxDark: string;
  dockBg: string;
  dockBorder: string;
  accent: string;
  buntingColors: string[];
  bokehColor: string;
}

export interface GameSettings {
  animationSpeed: number; // 0.6 to 2.0
  roundDurationMs: number; // 1200 to 5000
  revealDurationMs: number; // 1000 to 4500
  soundEnabled: boolean;
  musicEnabled: boolean;
  narrationEnabled: boolean;
  volume: number; // 0 to 1
  theme: ThemeId;
  mode: ExecutionMode;
  stageFormat: StageFormat;
  fps: 30 | 60;
}

export interface GameSnapshot {
  phase: GamePhase;
  paused: boolean;
  round: number;
  remainingCards: number;
  totalCards: number;
  players: Array<{
    id: number;
    name: string;
    avatar: AvatarId;
    progress: number;
    themeColor: string;
    lastRoundMatched: boolean;
    board: Array<{ number: number; color: CardColorId; marked: boolean }>;
  }>;
  currentCard: Card | null;
  history: HistoryEntry[];
  winners: number[];
  isTie: boolean;
  lastMatchedPlayerIds: number[];
  settings: GameSettings;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
