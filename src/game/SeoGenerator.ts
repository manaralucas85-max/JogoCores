import { AVATAR_LIST } from './GameConfig';
import { GameSnapshot } from './types';

export interface SeoPack {
  youtubeTitle: string;
  youtubeDescription: string;
  youtubeTags: string;
  instagramCaption: string;
  instagramHashtags: string;
  altText: string;
  filenameSlug: string;
  checks: Array<{ label: string; ok: boolean; detail: string }>;
}

function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function avatarLabel(id: string): string {
  return AVATAR_LIST.find((a) => a.id === id)?.label || id;
}

/**
 * Generates ready-to-use, kid-safe SEO packs for YouTube Kids (16:9 4P)
 * and Instagram Feed Square (1:1 2P Duel) based on live match state.
 */
export class SeoGenerator {
  public static generate(snapshot: GameSnapshot, variant = 0): SeoPack {
    const isSquare = snapshot.settings.stageFormat === 'instagram2p';
    const players = snapshot.players;
    const p1 = players[0];
    const p2 = players[1];
    const namesList = players.map((p) => p.name).join(', ');
    const avatarsList = players.map((p) => avatarLabel(p.avatar)).join(', ');

    const hasWinner = snapshot.phase === 'VICTORY' && snapshot.winners.length > 0;
    const winnerNames = hasWinner
      ? snapshot.winners
          .map((id) => players.find((p) => p.id === id)?.name || '')
          .filter(Boolean)
          .join(' e ')
      : '';

    const roundsText = snapshot.round > 0 ? `${snapshot.round} rodadas` : 'sorteio de 25 cartas';

    const ytTitlesSquare = [
      `${p1.name} vs ${p2.name}: Duelo dos Números e Cores!`,
      `Quem Vence? ${avatarLabel(p1.avatar)} x ${avatarLabel(p2.avatar)} nos Números`,
      `Desafio Infantil: ${p1.name} contra ${p2.name} (1 a 5)`,
    ];

    const ytTitlesWide = [
      `Batalha dos Números e Cores: ${players.length} Jogadores!`,
      `Quem Completa 5 Estrelas? Jogo Infantil de Cores`,
      `Corrida dos Números 1 a 5: ${namesList} Jogando!`,
    ];

    const rawYtTitle = isSquare
      ? ytTitlesSquare[variant % ytTitlesSquare.length]
      : ytTitlesWide[variant % ytTitlesWide.length];

    const youtubeTitle = rawYtTitle.slice(0, 70);

    const ytHooks = isSquare
      ? [
          `Neste duelo quadrado super divertido, ${p1.name} (${avatarLabel(p1.avatar)}) enfrenta ${p2.name} (${avatarLabel(p2.avatar)}) para ver quem acende as 5 estrelas primeiro!`,
          `Prepare a torcida! ${p1.name} e ${p2.name} disputam carta por carta para combinar exatamente o número (1 a 5) e a cor sorteada.`,
          `Quem vai vencer este duelo de números e cores? Acompanhe cada rodada e torça pelo seu mascote favorito!`,
        ]
      : [
          `Quatro amigos entraram na arena: ${namesList} (${avatarsList})! Quem vai acertar número e cor exatos e completar as 5 estrelas primeiro?`,
          `Diversão educativa para crianças! Na Batalha dos Números e Cores, cada jogador precisa encontrar o mesmo número (1 a 5) e a mesma cor do baralho central.`,
          `Jogo de tabuleiro infantil animado para aprender números e cores brincando! Assista até o final para descobrir o grande campeão.`,
        ];

    const resultLine = hasWinner
      ? snapshot.isTie
        ? `Resultado final: Empate incrível entre ${winnerNames} em ${roundsText}!`
        : `Resultado final: ${winnerNames} venceu em ${roundsText}!`
      : `Torça junto com as crianças em cada rodada de sorteio (${roundsText})!`;

    const youtubeDescription = [
      ytHooks[variant % ytHooks.length],
      '',
      'Como funciona o jogo:',
      '• Cada jogador tem 5 cartas com cores diferentes (Vermelho, Azul, Amarelo, Verde e Roxo).',
      '• Os números vão de 1 a 5 e podem se repetir no mesmo tabuleiro.',
      '• Para marcar uma estrela, é preciso acertar o NÚMERO e a COR juntos!',
      '• O primeiro a marcar 5/5 estrelas vence a partida.',
      '',
      resultLine,
      '',
      'Se gostou da brincadeira, deixe o like e inscreva-se para mais batalhas educativas!',
      '',
      '#BatalhaDosNumerosECores #JogoInfantil #EducacaoInfantil #NumerosECores #YouTubeKids',
    ].join('\n');

    const baseTags = [
      'batalha dos numeros e cores',
      'jogo infantil',
      'numeros e cores',
      'aprender numeros',
      'aprender cores',
      'jogo educativo infantil',
      'youtube kids brasil',
      'jogo de tabuleiro infantil',
      'desenho educativo',
      'atividade infantil',
      'cores em portugues',
      'numeros de 1 a 5',
      ...(isSquare ? ['duelo infantil', 'jogo de 2 jogadores', 'reels educativo'] : ['4 jogadores', 'competicao infantil']),
      ...players.map((p) => avatarLabel(p.avatar).toLowerCase()),
    ];

    let youtubeTags = '';
    for (const tag of baseTags) {
      const candidate = youtubeTags ? `${youtubeTags}, ${tag}` : tag;
      if (candidate.length <= 490) {
        youtubeTags = candidate;
      }
    }

    const igHooks = isSquare
      ? [
          `DUELO DO DIA: ${p1.name} (${avatarLabel(p1.avatar)}) x ${p2.name} (${avatarLabel(p2.avatar)})!`,
          `Quem leva as 5 estrelas? ${p1.name} ou ${p2.name}?`,
          `Desafio rápido para crianças: acerte número + cor antes do oponente!`,
        ]
      : [
          `Batalha dos Números e Cores com 4 participantes: ${namesList}!`,
          `Qual mascote você acha que vence hoje? ${avatarsList}!`,
          `Jogo educativo animado: número e cor precisam combinar juntos!`,
        ];

    const instagramCaption = [
      igHooks[variant % igHooks.length],
      '',
      'Regra de ouro: só vale marcar quando o NÚMERO (1 a 5) e a COR (Vermelho, Azul, Amarelo, Verde ou Roxo) são exatamente iguais à carta sorteada.',
      '',
      hasWinner
        ? snapshot.isTie
          ? `Final emocionante: empate entre ${winnerNames} em ${roundsText}!`
          : `Parabéns ${winnerNames}, campeão em ${roundsText}!`
        : 'Comente aqui embaixo para quem vai a sua torcida e salve o post para brincar com as crianças!',
      '',
      'Envie para pais e professores que amam jogos educativos!',
    ].join('\n');

    const instagramHashtags = [
      '#batalhadosnumerosecores',
      '#jogoinfantil',
      '#educacaoinfantil',
      '#aprendendobrincando',
      '#numerosecores',
      '#jogoseducativos',
      '#brincadeirainfantil',
      '#paisefilhos',
      '#professoras',
      '#alfabetizacao',
      isSquare ? '#dueloinfantil' : '#jogodetabuleiro',
      '#criancas',
      '#atividadesludicas',
      '#pedagogia',
      '#conteudoeducativo',
    ].join(' ');

    const altText = isSquare
      ? `Duelo quadrado para Instagram entre ${p1.name} (${avatarLabel(p1.avatar)}) e ${p2.name} (${avatarLabel(p2.avatar)}) no jogo educativo Batalha dos Números e Cores, com cartas coloridas numeradas de 1 a 5 e estrelas de progresso.`
      : `Jogo infantil Batalha dos Números e Cores com 4 jogadores (${namesList}) em tabuleiros de madeira coloridos, cartas de 1 a 5 e baralho central para YouTube Kids.`;

    const filenameSlug = isSquare
      ? `duelo-instagram-1080x1080-${slugify(p1.name)}-vs-${slugify(p2.name)}`
      : `batalha-numeros-cores-1920x1080-${slugify(namesList)}`;

    const tagCount = youtubeTags.split(',').filter((s) => s.trim()).length;
    const hashtagCount = instagramHashtags.split(' ').filter(Boolean).length;

    const checks = [
      {
        label: 'Título YouTube ideal (30–60 car.)',
        ok: youtubeTitle.length >= 30 && youtubeTitle.length <= 60,
        detail: `${youtubeTitle.length} caracteres`,
      },
      {
        label: 'Descrição rica com regras e CTA',
        ok: youtubeDescription.length >= 160,
        detail: `${youtubeDescription.length} caracteres`,
      },
      {
        label: 'Tags YouTube dentro do limite (≤500)',
        ok: youtubeTags.length <= 500 && tagCount >= 10,
        detail: `${tagCount} tags · ${youtubeTags.length}/500`,
      },
      {
        label: 'Hashtags Instagram calibradas (10–20)',
        ok: hashtagCount >= 10 && hashtagCount <= 20,
        detail: `${hashtagCount} hashtags`,
      },
    ];

    return {
      youtubeTitle,
      youtubeDescription,
      youtubeTags,
      instagramCaption,
      instagramHashtags,
      altText,
      filenameSlug,
      checks,
    };
  }
}
