export type NoteColor =
  | 'default'
  | 'lavender'
  | 'sage'
  | 'sand'
  | 'sky'
  | 'rose'
  | 'peach'
  | 'mist';

export type NavSection =
  | { type: 'home' }
  | { type: 'all' }
  | { type: 'favorites' }
  | { type: 'archive' }
  | { type: 'trash' }
  | { type: 'label'; labelId: string };

export type SortOption = 'updated_desc' | 'updated_asc' | 'title_asc' | 'created_desc';

export interface Label {
  id: string;
  name: string;
  color: string;
}

export interface Note {
  id: string;
  title: string;
  contentHtml: string;
  coverImage?: string;
  color: NoteColor;
  customColor?: string;
  labelIds: string[];
  isFavorite: boolean;
  isArchived: boolean;
  isTrashed: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface NoteColorTheme {
  id: NoteColor;
  name: string;
  previewHex: string;
  swatchClass: string;
  cardClass: string;
  sheetClass: string;
}

export const NOTE_COLOR_THEMES: Record<NoteColor, NoteColorTheme> = {
  default: {
    id: 'default',
    name: 'Trắng tinh',
    previewHex: '#FFFFFF',
    swatchClass: 'bg-white border-slate-300 dark:bg-slate-800 dark:border-slate-600',
    cardClass:
      'bg-white dark:bg-[#1B1D24] border-slate-200/90 dark:border-slate-800',
    sheetClass:
      'bg-white dark:bg-[#1B1D24] border-slate-200/80 dark:border-slate-800',
  },
  lavender: {
    id: 'lavender',
    name: 'Tím dịu',
    previewHex: '#D8C7F5',
    swatchClass: 'bg-[#D8C7F5] border-[#B295EA] dark:bg-[#34284E] dark:border-[#634DA0]',
    cardClass:
      'bg-[#E6DCFA] dark:bg-[#2B2241] border-[#C5B0EE] dark:border-[#4D3B7B]',
    sheetClass:
      'bg-[#EAE1FB] dark:bg-[#261E3A] border-[#CCB8F2] dark:border-[#45356F]',
  },
  sage: {
    id: 'sage',
    name: 'Lá dịu',
    previewHex: '#BCE2CB',
    swatchClass: 'bg-[#BCE2CB] border-[#86C7A1] dark:bg-[#20382C] dark:border-[#3D6B54]',
    cardClass:
      'bg-[#D2EDDC] dark:bg-[#1E3328] border-[#A7D9BB] dark:border-[#345946]',
    sheetClass:
      'bg-[#D8F0E1] dark:bg-[#1B2E24] border-[#AEDEC1] dark:border-[#2F5140]',
  },
  sand: {
    id: 'sand',
    name: 'Vàng kem',
    previewHex: '#F5DFA6',
    swatchClass: 'bg-[#F5DFA6] border-[#DDB861] dark:bg-[#3B301B] dark:border-[#735D33]',
    cardClass:
      'bg-[#F9E9BE] dark:bg-[#332A19] border-[#E7CA82] dark:border-[#5D4B2B]',
    sheetClass:
      'bg-[#FAEDC9] dark:bg-[#2D2517] border-[#EAD08F] dark:border-[#524327]',
  },
  sky: {
    id: 'sky',
    name: 'Biển nhạt',
    previewHex: '#C1DFF7',
    swatchClass: 'bg-[#C1DFF7] border-[#87BCEB] dark:bg-[#1F3145] dark:border-[#3B5F86]',
    cardClass:
      'bg-[#D4E9FA] dark:bg-[#1E2C3D] border-[#A6CEEE] dark:border-[#345171]',
    sheetClass:
      'bg-[#DBEEFC] dark:bg-[#1B2837] border-[#B0D4F2] dark:border-[#2F4966]',
  },
  rose: {
    id: 'rose',
    name: 'Hồng phấn',
    previewHex: '#F6CAD8',
    swatchClass: 'bg-[#F6CAD8] border-[#DF95AD] dark:bg-[#412330] dark:border-[#7B4058]',
    cardClass:
      'bg-[#FADCE5] dark:bg-[#381F29] border-[#EAB2C4] dark:border-[#633447]',
    sheetClass:
      'bg-[#FCE2EA] dark:bg-[#321C25] border-[#EEBACB] dark:border-[#582F40]',
  },
  peach: {
    id: 'peach',
    name: 'Cam đào',
    previewHex: '#FAD1B3',
    swatchClass: 'bg-[#FAD1B3] border-[#E4A173] dark:bg-[#412B1D] dark:border-[#7C5035]',
    cardClass:
      'bg-[#FCE0CA] dark:bg-[#382519] border-[#EEBD98] dark:border-[#64412C]',
    sheetClass:
      'bg-[#FDE5D2] dark:bg-[#322117] border-[#F1C5A3] dark:border-[#593A27]',
  },
  mist: {
    id: 'mist',
    name: 'Xám khói',
    previewHex: '#D2D8E0',
    swatchClass: 'bg-[#D2D8E0] border-[#A3AEBC] dark:bg-[#2A2F3A] dark:border-[#50586B]',
    cardClass:
      'bg-[#E0E4EA] dark:bg-[#252A34] border-[#BFC7D2] dark:border-[#434B5B]',
    sheetClass:
      'bg-[#E5E9EE] dark:bg-[#22262F] border-[#C7CED8] dark:border-[#3B4250]',
  },
};

export function isHexColorDark(hex?: string): boolean {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return false;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.54;
}

export function getCustomNoteSurface(customColor?: string): {
  style?: { backgroundColor: string; borderColor: string };
  toneClass: string;
} {
  if (!customColor || !/^#[0-9a-fA-F]{6}$/.test(customColor)) {
    return { toneClass: '' };
  }
  const dark = isHexColorDark(customColor);
  return {
    style: {
      backgroundColor: customColor,
      borderColor: dark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)',
    },
    toneClass: dark ? 'custom-bg-dark text-slate-100' : 'custom-bg-light text-slate-900',
  };
}

export const LABEL_COLOR_PALETTE = [
  { id: 'emerald', hex: '#16A34A', name: 'Xanh lá' },
  { id: 'violet', hex: '#7C5CE6', name: 'Tím' },
  { id: 'blue', hex: '#2563EB', name: 'Xanh dương' },
  { id: 'amber', hex: '#D97706', name: 'Hổ phách' },
  { id: 'rose', hex: '#E11D48', name: 'Hồng đậm' },
  { id: 'teal', hex: '#0D9488', name: 'Ngọc lam' },
  { id: 'yellow', hex: '#EAB308', name: 'Vàng' },
  { id: 'pink', hex: '#EC4899', name: 'Hồng' },
  { id: 'gray', hex: '#64748B', name: 'Xám' },
];

export const COVER_PRESETS = [
  {
    id: 'journal-desk',
    name: 'Bàn làm việc sáng sớm',
    url: '/src/assets/images/journal_desk_cover_1796811489846.jpg',
  },
  {
    id: 'lavender-paper',
    name: 'Giấy gấp tối giản',
    url: '/src/assets/images/abstract_lavender_paper_1796811490540.jpg',
  },
];
