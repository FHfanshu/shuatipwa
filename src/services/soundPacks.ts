export type SoundEvent = 'tap' | 'correct' | 'wrong' | 'streak' | 'complete';

export type SoundPackId = 'copper' | 'mechanical' | 'arcade' | 'roblox' | 'brainrot' | 'cn-brainrot';

export interface SoundPackMeta {
  id: SoundPackId;
  name: string;
  tag: string;
  tagTone: 'normal' | 'chill' | 'game' | 'meme';
  description: string;
  /** Whether consecutive correct answers subtly pitch-shift the sample. */
  pitchScaleOnStreak?: boolean;
  /** Real audio clip paths under `public/` (relative to Vite BASE_URL). */
  samples: Record<SoundEvent, string[]>;
}

export const SOUND_PACKS: SoundPackMeta[] = [
  {
    id: 'copper',
    name: '经典清脆',
    tag: '正常',
    tagTone: 'normal',
    description: '多邻国原版清脆答对/答错/结算反馈，自习室友好',
    pitchScaleOnStreak: true,
    samples: {
      tap: ['sounds/normal/tap.mp3'],
      correct: ['sounds/normal/correct.mp3'],
      wrong: ['sounds/normal/wrong.mp3'],
      streak: ['sounds/normal/complete.mp3'],
      complete: ['sounds/normal/complete.mp3'],
    },
  },
  {
    id: 'mechanical',
    name: '机械解压',
    tag: '解压',
    tagTone: 'chill',
    description: '真实机械键盘敲击手感搭配清脆正误提示',
    pitchScaleOnStreak: true,
    samples: {
      tap: ['sounds/mechanical/tap.mp3'],
      correct: ['sounds/normal/correct.mp3'],
      wrong: ['sounds/normal/wrong.mp3'],
      streak: ['sounds/normal/complete.mp3'],
      complete: ['sounds/normal/complete.mp3'],
    },
  },
  {
    id: 'arcade',
    name: '马里奥街机',
    tag: '游戏',
    tagTone: 'game',
    description: '原版吃金币、掉命、1-UP 连击与通关小号',
    pitchScaleOnStreak: true,
    samples: {
      tap: ['sounds/normal/tap.mp3'],
      correct: ['sounds/arcade/correct.mp3'],
      wrong: ['sounds/arcade/wrong.mp3'],
      streak: ['sounds/arcade/streak.mp3'],
      complete: ['sounds/arcade/complete.mp3'],
    },
  },
  {
    id: 'roblox',
    name: '罗布乐思',
    tag: '鬼畜',
    tagTone: 'meme',
    description: '原版 Roblox Oof、Speed Coil、Gravity Coil 与经典点击',
    samples: {
      tap: ['sounds/roblox/click.mp3'],
      correct: ['sounds/roblox/coil.mp3', 'sounds/roblox/coin.mp3'],
      wrong: ['sounds/roblox/oof.mp3'],
      streak: ['sounds/roblox/coin.mp3'],
      complete: ['sounds/roblox/victory.mp3'],
    },
  },
  {
    id: 'brainrot',
    name: '极品脑腐',
    tag: '脑腐',
    tagTone: 'meme',
    description: '原版随机池：铁管落地、Vine Boom、Oof、Bruh、HUH?、67、冰冰冰、Tung Tung Tung',
    samples: {
      tap: ['sounds/roblox/click.mp3'],
      correct: [
        'sounds/brainrot/yippee.mp3',
        'sounds/brainrot/rizz.mp3',
        'sounds/brainrot/huh.mp3',
      ],
      wrong: [
        'sounds/brainrot/metal-pipe.mp3',
        'sounds/brainrot/vine-boom.mp3',
        'sounds/roblox/oof.mp3',
        'sounds/brainrot/bruh.mp3',
      ],
      streak: [
        'sounds/brainrot/67.mp3',
        'sounds/brainrot/bing-chilling.mp3',
        'sounds/brainrot/tung-tung.mp3',
      ],
      complete: [
        'sounds/brainrot/67.mp3',
        'sounds/brainrot/yippee.mp3',
        'sounds/brainrot/tung-tung.mp3',
      ],
    },
  },
  {
    id: 'cn-brainrot',
    name: '简中烂梗',
    tag: '简中脑腐',
    tagTone: 'meme',
    description: '嘎嘎滴辣虾、奶娃大笑、叮咚鸡、曼波、哈基米、奶龙、你干嘛、芭比Q、回答我随机轰炸',
    samples: {
      tap: ['sounds/cn-brainrot/ji.mp3', 'sounds/cn-brainrot/manbo.mp3'],
      correct: [
        'sounds/cn-brainrot/gagadilaxia.mp3',
        'sounds/cn-brainrot/manbo.mp3',
        'sounds/cn-brainrot/hajimi.mp3',
        'sounds/cn-brainrot/dingdongji.mp3',
        'sounds/cn-brainrot/nailong.mp3',
        'sounds/cn-brainrot/man.mp3',
        'sounds/cn-brainrot/social-credit.mp3',
      ],
      wrong: [
        'sounds/cn-brainrot/naiwa.mp3',
        'sounds/cn-brainrot/niganma.mp3',
        'sounds/cn-brainrot/bbq.mp3',
        'sounds/cn-brainrot/huidaw.mp3',
        'sounds/cn-brainrot/waibibabo.mp3',
        'sounds/cn-brainrot/xiehuapiaopiao.mp3',
      ],
      streak: [
        'sounds/cn-brainrot/gagadilaxia.mp3',
        'sounds/cn-brainrot/naiwa.mp3',
        'sounds/cn-brainrot/dingdongji.mp3',
        'sounds/cn-brainrot/hajimi.mp3',
        'sounds/cn-brainrot/chaojixiaorou.mp3',
      ],
      complete: [
        'sounds/cn-brainrot/gagadilaxia.mp3',
        'sounds/cn-brainrot/naiwa.mp3',
        'sounds/cn-brainrot/chaojixiaorou.mp3',
        'sounds/cn-brainrot/social-credit.mp3',
        'sounds/cn-brainrot/chinese-gong.mp3',
      ],
    },
  },
];

export function isValidSoundPackId(value: unknown): value is SoundPackId {
  return typeof value === 'string' && SOUND_PACKS.some(p => p.id === value);
}

export function getSoundPackMeta(packId: SoundPackId): SoundPackMeta {
  return SOUND_PACKS.find(p => p.id === packId) ?? SOUND_PACKS[0];
}
