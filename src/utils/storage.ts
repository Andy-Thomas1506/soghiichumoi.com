import { Label, Note } from '../types/note';

const NOTES_STORAGE_KEY = 'margin_notes_v1';
const LABELS_STORAGE_KEY = 'margin_labels_v1';
const THEME_STORAGE_KEY = 'margin_theme_v1';
const ZOOM_STORAGE_KEY = 'margin_zoom_v1';
const GUEST_ACCESS_STORAGE_KEY = 'margin_guest_access_v1';

const NOW = Date.now();
const DAY_MS = 24 * 60 * 60 * 1000;

export const DEFAULT_LABELS: Label[] = [
  { id: 'lbl-personal', name: 'Cá nhân', color: '#16A34A' },
  { id: 'lbl-work', name: 'Dự án', color: '#7C5CE6' },
  { id: 'lbl-ideas', name: 'Ý tưởng', color: '#D97706' },
];

export const DEFAULT_NOTES: Note[] = [
  {
    id: 'note-welcome-journal',
    title: 'Nhật ký hằng ngày',
    contentHtml:
      '<p>Hôm nay là một ngày nhiều năng lượng. Mình dành buổi sáng để sắp xếp lại bàn làm việc, ghi chép mục tiêu tuần mới và đọc tiếp chương sách còn dang dở.</p><h3>Điều biết ơn hôm nay</h3><ul><li>Không gian yên tĩnh buổi sáng với ánh nắng nhẹ bên cửa sổ.</li><li>Hoàn thành sớm bản phác thảo ý tưởng mới.</li></ul><p>Nhắc bản thân giữ nhịp độ đều đặn và ưu tiên những việc thực sự quan trọng.</p>',
    coverImage: '/src/assets/images/journal_desk_cover_1796811489846.jpg',
    color: 'default',
    labelIds: ['lbl-personal'],
    isFavorite: false,
    isArchived: false,
    isTrashed: false,
    createdAt: NOW - DAY_MS * 2,
    updatedAt: NOW - 1000 * 60 * 45,
  },
  {
    id: 'note-project-ideas',
    title: 'Ý tưởng dự án mới',
    contentHtml:
      '<p>Xây dựng không gian ghi chú cá nhân gọn gàng với khả năng gắn nhãn màu sắc, tìm kiếm tức thì và lưu trữ an toàn ngay trên trình duyệt.</p><h3>Các hạng mục trọng tâm</h3><div class="note-todo-item" data-checked="true"><input type="checkbox" class="note-todo-checkbox" checked /><span class="note-todo-text">Thiết kế giao diện 3 cột rõ ràng, dễ tập trung</span></div><div class="note-todo-item" data-checked="false"><input type="checkbox" class="note-todo-checkbox" /><span class="note-todo-text">Hoàn thiện bộ công cụ định dạng văn bản &amp; chèn ảnh</span></div><div class="note-todo-item" data-checked="false"><input type="checkbox" class="note-todo-checkbox" /><span class="note-todo-text">Xuất ghi chú sang định dạng Markdown để sao lưu</span></div>',
    coverImage: '/src/assets/images/abstract_lavender_paper_1796811490540.jpg',
    color: 'lavender',
    labelIds: ['lbl-work', 'lbl-ideas'],
    isFavorite: true,
    isArchived: false,
    isTrashed: false,
    createdAt: NOW - DAY_MS * 3,
    updatedAt: NOW - DAY_MS,
  },
  {
    id: 'note-reading-list',
    title: 'Ghi chú đọc sách & suy ngẫm',
    contentHtml:
      '<h2>Tóm tắt ý chính</h2><p>Ghi chép lại không phải để lưu trữ mọi câu chữ, mà để đối thoại với suy nghĩ của chính mình sau một khoảng thời gian.</p><blockquote>“Sự rõ ràng trong chữ viết phản ánh sự rõ ràng trong tư duy.”</blockquote><p>Cuối tuần này thử viết lại 3 bài học đáng nhớ nhất trong tháng vừa qua.</p>',
    color: 'sand',
    labelIds: ['lbl-personal', 'lbl-ideas'],
    isFavorite: false,
    isArchived: false,
    isTrashed: false,
    createdAt: NOW - DAY_MS * 5,
    updatedAt: NOW - DAY_MS * 2,
  },
];

export const GUEST_STORAGE_SCOPE = 'guest';

export function getAccountStorageScope(userId: string): string {
  return `user:${userId}`;
}

function getNotesStorageKey(scope: string): string {
  return `${NOTES_STORAGE_KEY}:${scope}`;
}

function getLabelsStorageKey(scope: string): string {
  return `${LABELS_STORAGE_KEY}:${scope}`;
}

export function loadNotes(scope: string = GUEST_STORAGE_SCOPE): Note[] {
  try {
    const scopedKey = getNotesStorageKey(scope);
    const raw = localStorage.getItem(scopedKey);
    if (raw === null) {
      if (scope === GUEST_STORAGE_SCOPE) {
        return [];
      }
      const legacyRaw = localStorage.getItem(NOTES_STORAGE_KEY);
      if (legacyRaw !== null) {
        try {
          const legacyParsed = JSON.parse(legacyRaw);
          if (Array.isArray(legacyParsed)) {
            const cleanedLegacy = legacyParsed.filter(
              (n) => n && (n.isTrashed || !isNoteEmpty(n))
            );
            localStorage.setItem(scopedKey, JSON.stringify(cleanedLegacy));
            localStorage.removeItem(NOTES_STORAGE_KEY);
            return cleanedLegacy;
          }
        } catch {
          // ignore legacy parse error
        }
      }
      localStorage.setItem(scopedKey, JSON.stringify(DEFAULT_NOTES));
      return DEFAULT_NOTES;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const cleaned = parsed.filter((n) => n && (n.isTrashed || !isNoteEmpty(n)));
      if (cleaned.length !== parsed.length) {
        try {
          localStorage.setItem(scopedKey, JSON.stringify(cleaned));
        } catch {
          // ignore storage errors
        }
      }
      return cleaned;
    }
    return scope === GUEST_STORAGE_SCOPE ? [] : DEFAULT_NOTES;
  } catch {
    return scope === GUEST_STORAGE_SCOPE ? [] : DEFAULT_NOTES;
  }
}

export function saveNotes(notes: Note[], scope: string = GUEST_STORAGE_SCOPE): void {
  try {
    localStorage.setItem(getNotesStorageKey(scope), JSON.stringify(notes));
  } catch (err) {
    console.error('Không thể lưu ghi chú vào localStorage:', err);
  }
}

export function loadLabels(scope: string = GUEST_STORAGE_SCOPE): Label[] {
  try {
    const scopedKey = getLabelsStorageKey(scope);
    const raw = localStorage.getItem(scopedKey);
    if (raw === null) {
      if (scope === GUEST_STORAGE_SCOPE) {
        return [];
      }
      const legacyRaw = localStorage.getItem(LABELS_STORAGE_KEY);
      if (legacyRaw !== null) {
        try {
          const legacyParsed = JSON.parse(legacyRaw);
          if (Array.isArray(legacyParsed)) {
            localStorage.setItem(scopedKey, JSON.stringify(legacyParsed));
            localStorage.removeItem(LABELS_STORAGE_KEY);
            return legacyParsed;
          }
        } catch {
          // ignore legacy parse error
        }
      }
      localStorage.setItem(scopedKey, JSON.stringify(DEFAULT_LABELS));
      return DEFAULT_LABELS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    return scope === GUEST_STORAGE_SCOPE ? [] : DEFAULT_LABELS;
  } catch {
    return scope === GUEST_STORAGE_SCOPE ? [] : DEFAULT_LABELS;
  }
}

export function saveLabels(labels: Label[], scope: string = GUEST_STORAGE_SCOPE): void {
  try {
    localStorage.setItem(getLabelsStorageKey(scope), JSON.stringify(labels));
  } catch (err) {
    console.error('Không thể lưu nhãn vào localStorage:', err);
  }
}

export function loadTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore storage errors
  }
}

export function loadZoom(): number {
  try {
    const raw = localStorage.getItem(ZOOM_STORAGE_KEY);
    const num = raw ? Number(raw) : 100;
    if (!Number.isNaN(num) && num >= 60 && num <= 300) return Math.round(num);
    return 100;
  } catch {
    return 100;
  }
}

export function saveZoom(zoom: number): void {
  try {
    localStorage.setItem(ZOOM_STORAGE_KEY, String(zoom));
  } catch {
    // ignore
  }
}

export function loadGuestAccess(): boolean {
  try {
    return localStorage.getItem(GUEST_ACCESS_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveGuestAccess(enabled: boolean): void {
  try {
    if (enabled) {
      localStorage.setItem(GUEST_ACCESS_STORAGE_KEY, 'true');
    } else {
      localStorage.removeItem(GUEST_ACCESS_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

const BLOCK_TEXT_TAGS = new Set([
  'P',
  'DIV',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'LI',
  'UL',
  'OL',
  'BLOCKQUOTE',
  'PRE',
  'HR',
  'TR',
  'TD',
  'TH',
  'SECTION',
  'ARTICLE',
]);

export function extractPlainText(html: string): string {
  if (!html) return '';
  if (typeof window === 'undefined') {
    return html
      .replace(/<[^>]+>/g, ' ')
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  const div = document.createElement('div');
  div.innerHTML = html;

  const chunks: string[] = [];
  const collectText = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      chunks.push(node.textContent || '');
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    if (el.tagName === 'BR') {
      chunks.push(' ');
      return;
    }
    const isBlock = BLOCK_TEXT_TAGS.has(el.tagName);
    if (isBlock) chunks.push(' ');
    for (const child of Array.from(el.childNodes)) {
      collectText(child);
    }
    if (isBlock) chunks.push(' ');
  };

  collectText(div);
  return chunks
    .join('')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function countWords(text: string): number {
  const cleaned = text.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function isNoteEmpty(note: Pick<Note, 'title' | 'contentHtml' | 'coverImage'>): boolean {
  if (note.title.trim().length > 0) return false;
  if (note.coverImage && note.coverImage.trim().length > 0) return false;
  if (/<img\b[^>]*\bsrc\s*=/i.test(note.contentHtml || '')) return false;
  return extractPlainText(note.contentHtml || '').length === 0;
}

export function countLines(html: string): number {
  if (!html) return 0;
  if (typeof window === 'undefined') {
    const raw = html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|h[1-6]|li|blockquote|pre|tr|section|article)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/[\u200B-\u200D\uFEFF]/g, '');
    return raw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean).length;
  }

  const div = document.createElement('div');
  div.innerHTML = html;

  const chunks: string[] = [];
  const collectLines = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      chunks.push(node.textContent || '');
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    if (el.tagName === 'BR') {
      chunks.push('\n');
      return;
    }
    const isBlock = BLOCK_TEXT_TAGS.has(el.tagName);
    if (isBlock) chunks.push('\n');
    for (const child of Array.from(el.childNodes)) {
      collectLines(child);
    }
    if (isBlock) chunks.push('\n');
  };

  collectLines(div);
  return chunks
    .join('')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean).length;
}

export function formatShortDate(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleDateString('vi-VN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatNumericDate(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatFullDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

const ALLOWED_TAGS = new Set([
  'H1',
  'H2',
  'H3',
  'P',
  'DIV',
  'BR',
  'B',
  'STRONG',
  'I',
  'EM',
  'U',
  'S',
  'STRIKE',
  'DEL',
  'UL',
  'OL',
  'LI',
  'BLOCKQUOTE',
  'IMG',
  'SPAN',
  'INPUT',
]);

export function sanitizeHtml(dirty: string): string {
  if (!dirty || typeof window === 'undefined') return '';
  const parser = new DOMParser();
  const doc = parser.parseFromString(dirty, 'text/html');

  const walk = (node: Node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as HTMLElement;
        if (!ALLOWED_TAGS.has(el.tagName)) {
          if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.tagName === 'IFRAME') {
            el.remove();
            continue;
          }
          // Unwrap disallowed container tags while keeping text
          const fragment = document.createDocumentFragment();
          while (el.firstChild) {
            fragment.appendChild(el.firstChild);
          }
          el.replaceWith(fragment);
          walk(node);
          continue;
        }

        // Strip dangerous attributes
        for (const attr of Array.from(el.attributes)) {
          const name = attr.name.toLowerCase();
          const val = attr.value.trim().toLowerCase();
          if (name.startsWith('on')) {
            el.removeAttribute(attr.name);
          } else if (name === 'src') {
            const safeSrc =
              val.startsWith('http://') ||
              val.startsWith('https://') ||
              val.startsWith('data:image/') ||
              val.startsWith('/src/assets/') ||
              val.startsWith('/assets/');
            if (!safeSrc) {
              el.removeAttribute('src');
            }
          } else if (
            !['class', 'style', 'type', 'checked', 'data-checked', 'alt', 'src'].includes(name)
          ) {
            el.removeAttribute(attr.name);
          } else if (name === 'style') {
            // Only preserve text-align in style
            const align = el.style.textAlign;
            el.removeAttribute('style');
            if (align && ['left', 'center', 'right', 'justify'].includes(align)) {
              el.style.textAlign = align;
            }
          }
        }

        if (el.tagName === 'INPUT') {
          const inputEl = el as HTMLInputElement;
          if (inputEl.type !== 'checkbox') {
            el.remove();
            continue;
          }
        }

        walk(el);
      }
    }
  };

  walk(doc.body);
  return doc.body.innerHTML;
}

export function noteToMarkdown(note: Note, labelNames: string[]): string {
  const title = note.title.trim() || 'Ghi chú chưa đặt tên';
  const temp = document.createElement('div');
  temp.innerHTML = note.contentHtml;

  const lines: string[] = [`# ${title}`, ''];
  if (labelNames.length > 0) {
    lines.push(`Nhãn: ${labelNames.join(', ')}`);
    lines.push('');
  }

  const convertNode = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent || '';
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const el = node as HTMLElement;
    const tag = el.tagName;

    if (el.classList.contains('note-todo-item')) {
      const checked = el.getAttribute('data-checked') === 'true';
      const text = el.querySelector('.note-todo-text')?.textContent || '';
      return `- [${checked ? 'x' : ' '}] ${text}\n`;
    }

    const inner = Array.from(el.childNodes).map(convertNode).join('');
    switch (tag) {
      case 'H1':
        return `# ${inner.trim()}\n\n`;
      case 'H2':
        return `## ${inner.trim()}\n\n`;
      case 'H3':
        return `### ${inner.trim()}\n\n`;
      case 'P':
      case 'DIV':
        return `${inner.trim()}\n\n`;
      case 'BR':
        return '\n';
      case 'B':
      case 'STRONG':
        return `**${inner}**`;
      case 'I':
      case 'EM':
        return `*${inner}*`;
      case 'U':
        return `<u>${inner}</u>`;
      case 'S':
      case 'STRIKE':
      case 'DEL':
        return `~~${inner}~~`;
      case 'BLOCKQUOTE':
        return `> ${inner.trim()}\n\n`;
      case 'UL':
        return `${Array.from(el.children)
          .map((li) => `- ${convertNode(li).trim()}`)
          .join('\n')}\n\n`;
      case 'OL':
        return `${Array.from(el.children)
          .map((li, idx) => `${idx + 1}. ${convertNode(li).trim()}`)
          .join('\n')}\n\n`;
      case 'LI':
        return inner;
      case 'IMG': {
        const src = el.getAttribute('src') || '';
        const alt = el.getAttribute('alt') || 'Hình ảnh';
        return `![${alt}](${src})\n\n`;
      }
      default:
        return inner;
    }
  };

  lines.push(Array.from(temp.childNodes).map(convertNode).join('').trim());
  return lines.join('\n');
}

export function compressImageFile(file: File, maxWidth = 1280): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const ratio = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.round(img.width * ratio);
        const height = Math.round(img.height * ratio);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Không thể xử lý hình ảnh'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.onerror = () => reject(new Error('Định dạng ảnh không hợp lệ'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh'));
    reader.readAsDataURL(file);
  });
}
