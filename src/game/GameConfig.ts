import { AvatarId, CardColorId, ColorDef, GameSettings, Rect, ThemeDef, ThemeId } from './types';

export const STAGE_WIDTH = 1920;
export const STAGE_HEIGHT = 1080;

export const CARD_NUMBERS: Array<1 | 2 | 3 | 4 | 5> = [1, 2, 3, 4, 5];

export const COLOR_ORDER: CardColorId[] = ['VERMELHO', 'AZUL', 'AMARELO', 'VERDE', 'ROXO'];

export const COLORS: Record<CardColorId, ColorDef> = {
  VERMELHO: {
    id: 'VERMELHO',
    label: 'VERMELHO',
    fill: '#EF3340',
    fillLight: '#FF7D86',
    fillDark: '#B31622',
    border: '#8A0F18',
    shadow: 'rgba(138, 15, 24, 0.45)',
    textColor: '#FFFFFF',
    textStroke: '#7A0C14',
    labelBg: 'rgba(122, 12, 20, 0.48)',
    labelColor: '#FFFFFF',
    shape: 'circle',
  },
  AZUL: {
    id: 'AZUL',
    label: 'AZUL',
    fill: '#1E7CF2',
    fillLight: '#75B8FF',
    fillDark: '#0D4CA6',
    border: '#08367A',
    shadow: 'rgba(8, 54, 122, 0.45)',
    textColor: '#FFFFFF',
    textStroke: '#07306E',
    labelBg: 'rgba(7, 48, 110, 0.48)',
    labelColor: '#FFFFFF',
    shape: 'diamond',
  },
  AMARELO: {
    id: 'AMARELO',
    label: 'AMARELO',
    fill: '#FFCA1A',
    fillLight: '#FFE985',
    fillDark: '#CC8D00',
    border: '#996400',
    shadow: 'rgba(138, 88, 0, 0.42)',
    textColor: '#FFFFFF',
    textStroke: '#7A4C00',
    labelBg: 'rgba(122, 76, 0, 0.56)',
    labelColor: '#FFFDF5',
    shape: 'star',
  },
  VERDE: {
    id: 'VERDE',
    label: 'VERDE',
    fill: '#1CB857',
    fillLight: '#72E69A',
    fillDark: '#0E7B37',
    border: '#0A5A27',
    shadow: 'rgba(10, 90, 39, 0.45)',
    textColor: '#FFFFFF',
    textStroke: '#084D21',
    labelBg: 'rgba(8, 77, 33, 0.50)',
    labelColor: '#FFFFFF',
    shape: 'triangle',
  },
  ROXO: {
    id: 'ROXO',
    label: 'ROXO',
    fill: '#8E43F5',
    fillLight: '#C596FF',
    fillDark: '#591BB5',
    border: '#3F1085',
    shadow: 'rgba(63, 16, 133, 0.45)',
    textColor: '#FFFFFF',
    textStroke: '#380D78',
    labelBg: 'rgba(56, 13, 120, 0.50)',
    labelColor: '#FFFFFF',
    shape: 'hex',
  },
};

export const AVATAR_LIST: Array<{ id: AvatarId; label: string; emoji: string }> = [
  { id: 'bear', label: 'Ursinho', emoji: '🐻' },
  { id: 'bunny', label: 'Coelhinho', emoji: '🐰' },
  { id: 'cat', label: 'Gatinho', emoji: '🐱' },
  { id: 'dino', label: 'Dinossauro', emoji: '🦖' },
];

export const DEFAULT_PLAYERS: Array<{
  id: number;
  name: string;
  avatar: AvatarId;
  themeColor: string;
  themeColorDark: string;
  themeColorLight: string;
}> = [
  {
    id: 0,
    name: 'Léo',
    avatar: 'bear',
    themeColor: '#FF6B35',
    themeColorDark: '#BF3E0E',
    themeColorLight: '#FFA985',
  },
  {
    id: 1,
    name: 'Maya',
    avatar: 'bunny',
    themeColor: '#E84393',
    themeColorDark: '#A31F61',
    themeColorLight: '#F9A8D4',
  },
  {
    id: 2,
    name: 'Téo',
    avatar: 'cat',
    themeColor: '#00B4D8',
    themeColorDark: '#007799',
    themeColorLight: '#80E5FA',
  },
  {
    id: 3,
    name: 'Bela',
    avatar: 'dino',
    themeColor: '#2EC4B6',
    themeColorDark: '#167F75',
    themeColorLight: '#91ECE3',
  },
];

export const THEMES: Record<ThemeId, ThemeDef> = {
  solar: {
    id: 'solar',
    name: 'Estúdio Solar',
    bgTop: '#1A73E8',
    bgMid: '#3FA9F5',
    bgBottom: '#FFF1C1',
    spotlightA: 'rgba(255, 244, 179, 0.34)',
    spotlightB: 'rgba(255, 255, 255, 0.22)',
    woodOuter: '#A4622B',
    woodMid: '#C88442',
    woodInner: '#E7B374',
    woodHighlight: '#F7D8A8',
    boardBg: '#FFFDF6',
    boardBorder: '#D49A5A',
    headerBg: '#FFF9E8',
    headerBorder: '#E5A138',
    deckBoxBg: '#8B4F22',
    deckBoxDark: '#592E10',
    dockBg: 'rgba(255, 251, 238, 0.96)',
    dockBorder: '#D99E4E',
    accent: '#FF9F1C',
    buntingColors: ['#EF3340', '#FFCA1A', '#1CB857', '#1E7CF2', '#8E43F5'],
    bokehColor: 'rgba(255, 252, 224, 0.22)',
  },
  toyroom: {
    id: 'toyroom',
    name: 'Sala de Brinquedos',
    bgTop: '#FF758F',
    bgMid: '#FFB3A7',
    bgBottom: '#FFF3D9',
    spotlightA: 'rgba(255, 245, 200, 0.38)',
    spotlightB: 'rgba(255, 224, 240, 0.25)',
    woodOuter: '#B86B43',
    woodMid: '#DCA06F',
    woodInner: '#F4CE9E',
    woodHighlight: '#FDE8C9',
    boardBg: '#FFFCF8',
    boardBorder: '#D99B70',
    headerBg: '#FFF8F0',
    headerBorder: '#F26B7A',
    deckBoxBg: '#9C5133',
    deckBoxDark: '#69321C',
    dockBg: 'rgba(255, 249, 242, 0.96)',
    dockBorder: '#E29E72',
    accent: '#F25C78',
    buntingColors: ['#FFCA1A', '#8E43F5', '#1E7CF2', '#EF3340', '#1CB857'],
    bokehColor: 'rgba(255, 255, 255, 0.28)',
  },
  garden: {
    id: 'garden',
    name: 'Jardim Mágico',
    bgTop: '#0CA678',
    bgMid: '#4FD1C5',
    bgBottom: '#E9FAC8',
    spotlightA: 'rgba(255, 255, 210, 0.34)',
    spotlightB: 'rgba(210, 255, 240, 0.26)',
    woodOuter: '#7F5539',
    woodMid: '#B08968',
    woodInner: '#DDB892',
    woodHighlight: '#F0D9BE',
    boardBg: '#FCFFF7',
    boardBorder: '#9F7A52',
    headerBg: '#F9FFF0',
    headerBorder: '#37B24D',
    deckBoxBg: '#6F482F',
    deckBoxDark: '#472B1A',
    dockBg: 'rgba(249, 255, 244, 0.96)',
    dockBorder: '#9C784E',
    accent: '#37B24D',
    buntingColors: ['#FFCA1A', '#EF3340', '#1E7CF2', '#8E43F5', '#FF8C42'],
    bokehColor: 'rgba(255, 255, 224, 0.25)',
  },
};

export const DEFAULT_SETTINGS: GameSettings = {
  animationSpeed: 1.0,
  roundDurationMs: 2600,
  revealDurationMs: 2100,
  soundEnabled: true,
  musicEnabled: false,
  narrationEnabled: true,
  volume: 0.72,
  theme: 'solar',
  mode: 'auto',
  stageFormat: 'youtube4p',
  fps: 60,
};

// Symmetrical 1920x1080 layout geometry (YouTube Kids 4 Players)
export const LAYOUT = {
  header: { x: 260, y: 18, w: 1400, h: 102 } as Rect,
  deckCenter: { x: 960, y: 505 },
  deckZone: { x: 785, y: 318, w: 350, h: 374 } as Rect,
  historyDock: { x: 76, y: 924, w: 1768, h: 132 } as Rect,
  playerQuadrants: [
    { x: 46, y: 148, w: 696, h: 356 } as Rect,   // P1 Top Left
    { x: 1178, y: 148, w: 696, h: 356 } as Rect, // P2 Top Right
    { x: 46, y: 534, w: 696, h: 356 } as Rect,   // P3 Bottom Left
    { x: 1178, y: 534, w: 696, h: 356 } as Rect, // P4 Bottom Right
  ],
};

// Dedicated 1080x1080 Square layout geometry (Instagram Duel 2 Players)
export const SQUARE_WIDTH = 1080;
export const SQUARE_HEIGHT = 1080;

export const SQUARE_LAYOUT = {
  header: { x: 44, y: 18, w: 992, h: 78 } as Rect,
  deckCenter: { x: 540, y: 526 },
  historyDock: { x: 44, y: 958, w: 992, h: 104 } as Rect,
  playerBoards: [
    { x: 76, y: 112, w: 928, h: 262 } as Rect, // P1 Top
    { x: 76, y: 676, w: 928, h: 262 } as Rect, // P2 Bottom
  ],
};

export function getStageDimensions(format: 'youtube4p' | 'instagram2p'): { w: number; h: number } {
  return format === 'instagram2p'
    ? { w: SQUARE_WIDTH, h: SQUARE_HEIGHT }
    : { w: STAGE_WIDTH, h: STAGE_HEIGHT };
}
