import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Bookmark,
  Check,
  Copy,
  Download,
  Eye,
  ImagePlus,
  Menu,
  MoreVertical,
  Palette,
  RotateCcw,
  Star,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  COVER_PRESETS,
  getCustomNoteSurface,
  Label,
  LABEL_COLOR_PALETTE,
  Note,
  NOTE_COLOR_THEMES,
  NoteColor,
} from '../types/note';
import {
  compressImageFile,
  countLines,
  formatFullDateTime,
  formatNumericDate,
  isNoteEmpty,
  noteToMarkdown,
  sanitizeHtml,
} from '../utils/storage';
import { ActiveFormats, EditorToolbar } from './EditorToolbar';

interface NoteEditorProps {
  note: Note | null;
  labels: Label[];
  onUpdateNote: (id: string, patch: Partial<Note>) => void;
  onToggleLabel: (noteId: string, labelId: string) => void;
  onCreateAndAttachLabel: (noteId: string, name: string, color: string) => void;
  onDuplicateNote: (id: string) => void;
  onTrashNote: (id: string) => void;
  onRestoreNote: (id: string) => void;
  onPermanentDelete: (id: string) => void;
  onCreateNote: () => void;
  listCollapsed: boolean;
  onExpandList: () => void;
  onBackToListMobile: () => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  focusTitleSignal: number;
  onBackFromArchive?: () => void;
  isTrashView?: boolean;
}

interface EditorSnapshot {
  title: string;
  contentHtml: string;
  color: NoteColor;
  customColor?: string;
  coverImage?: string;
}

type HistoryBurstKey = 'title' | 'body' | 'color';

interface NoteHistoryStack {
  past: EditorSnapshot[];
  present: EditorSnapshot;
  future: EditorSnapshot[];
  lastBurstKey?: HistoryBurstKey;
  lastBurstTime?: number;
}

const MAX_HISTORY_STEPS = 100;
// Session-only in-memory undo/redo stack (intentionally cleared on page reload/exit)
const sessionHistoryMap = new Map<string, NoteHistoryStack>();

function areSnapshotsEqual(a: EditorSnapshot, b: EditorSnapshot): boolean {
  return (
    a.title === b.title &&
    a.contentHtml === b.contentHtml &&
    a.color === b.color &&
    (a.customColor || '') === (b.customColor || '') &&
    (a.coverImage || '') === (b.coverImage || '')
  );
}

export const NoteEditor: React.FC<NoteEditorProps> = ({
  note,
  labels,
  onUpdateNote,
  onToggleLabel,
  onCreateAndAttachLabel,
  onDuplicateNote,
  onTrashNote,
  onRestoreNote,
  onPermanentDelete,
  onCreateNote,
  listCollapsed,
  onExpandList,
  onBackToListMobile,
  zoom,
  onZoomChange,
  focusTitleSignal,
  onBackFromArchive,
  isTrashView = false,
}) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const titleInputRef = useRef<HTMLTextAreaElement>(null);
  const titleMirrorRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const canvasInnerRef = useRef<HTMLDivElement>(null);
  const coverFileInputRef = useRef<HTMLInputElement>(null);
  const leftMetaGroupRef = useRef<HTMLDivElement>(null);
  const metaTextRef = useRef<HTMLDivElement>(null);
  const fullMetaMeasureRef = useRef<HTMLDivElement>(null);
  const statusMetaMeasureRef = useRef<HTMLDivElement>(null);
  const lastNoteIdRef = useRef<string | null>(null);
  const breakNextBodyBurstRef = useRef(false);

  const [menuOpen, setMenuOpen] = useState(false);
  const [sheetColorOpen, setSheetColorOpen] = useState(false);
  const [tagPopoverOpen, setTagPopoverOpen] = useState(false);
  const [coverModalOpen, setCoverModalOpen] = useState(false);
  const [trashConfirmAction, setTrashConfirmAction] = useState<'restore' | 'delete' | null>(null);
  const [coverUrlInput, setCoverUrlInput] = useState('');
  const [coverBroken, setCoverBroken] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [saveBadge, setSaveBadge] = useState<'saved' | 'saving'>('saved');
  const [showFullDates, setShowFullDates] = useState(true);
  const [showSaveStatus, setShowSaveStatus] = useState(true);
  const [historyFlags, setHistoryFlags] = useState({ canUndo: false, canRedo: false });
  const [isTitleFocused, setIsTitleFocused] = useState(false);
  const [shouldWrapTitle, setShouldWrapTitle] = useState(true);
  const [zoomedSheetWidth, setZoomedSheetWidth] = useState<number | null>(null);
  const [viewModeByNoteId, setViewModeByNoteId] = useState<Record<string, boolean>>({});
  const viewMode = Boolean(note && !note.isTrashed && viewModeByNoteId[note.id]);

  const [activeFormats, setActiveFormats] = useState<ActiveFormats>({
    block: 'p',
    isTodo: false,
    isList: false,
    bold: false,
    italic: false,
    underline: false,
    strikeThrough: false,
    align: 'left',
  });

  const getOrInitHistory = useCallback((targetNote: Note): NoteHistoryStack => {
    const existing = sessionHistoryMap.get(targetNote.id);
    if (existing) return existing;
    const initial: EditorSnapshot = {
      title: targetNote.title,
      contentHtml: targetNote.contentHtml,
      color: targetNote.color,
      customColor: targetNote.customColor,
      coverImage: targetNote.coverImage,
    };
    const created: NoteHistoryStack = { past: [], present: initial, future: [] };
    sessionHistoryMap.set(targetNote.id, created);
    return created;
  }, []);

  // Sync contentEditable innerHTML & session history flags ONLY when switching to a different note
  useEffect(() => {
    setCoverBroken(false);
    setMenuOpen(false);
    setSheetColorOpen(false);
    setTagPopoverOpen(false);
    setTrashConfirmAction(null);
    setIsTitleFocused(false);
    breakNextBodyBurstRef.current = false;
    setActiveFormats({
      block: 'p',
      isTodo: false,
      isList: false,
      bold: false,
      italic: false,
      underline: false,
      strikeThrough: false,
      align: 'left',
    });
    if (note) {
      const stack = getOrInitHistory(note);
      stack.present = {
        ...stack.present,
        title: note.title,
        contentHtml: note.contentHtml,
        color: note.color,
        customColor: note.customColor,
        coverImage: note.coverImage,
      };
      setHistoryFlags({
        canUndo: stack.past.length > 0,
        canRedo: stack.future.length > 0,
      });
    } else {
      setHistoryFlags({ canUndo: false, canRedo: false });
    }
    if (!editorRef.current) return;
    if (note) {
      if (lastNoteIdRef.current !== note.id) {
        editorRef.current.innerHTML = note.contentHtml || '';
        lastNoteIdRef.current = note.id;
        if (titleInputRef.current) {
          titleInputRef.current.style.height = '';
        }
      }
    } else {
      editorRef.current.innerHTML = '';
      lastNoteIdRef.current = null;
    }
  }, [note?.id]);

  // Focus title input when creating a brand new note
  useEffect(() => {
    if (focusTitleSignal > 0 && note) {
      requestAnimationFrame(() => {
        titleInputRef.current?.focus();
      });
    }
  }, [focusTitleSignal]);

  const getSelectedTodoItem = useCallback((root: HTMLElement): HTMLElement | null => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return null;
    const node = sel.anchorNode;
    if (!node || !root.contains(node)) return null;
    const el = node instanceof HTMLElement ? node : node.parentElement;
    return el ? (el.closest('.note-todo-item') as HTMLElement | null) : null;
  }, []);

  const getSelectedListItem = useCallback((root: HTMLElement): HTMLElement | null => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return null;
    const node = sel.anchorNode;
    if (!node || !root.contains(node)) return null;
    const el = node instanceof HTMLElement ? node : node.parentElement;
    return el ? (el.closest('li') as HTMLElement | null) : null;
  }, []);

  const updateActiveFormats = useCallback(() => {
    if (!editorRef.current) return;
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;
    const anchor = selection.anchorNode;
    if (!anchor || !editorRef.current.contains(anchor)) return;

    const todoItem = getSelectedTodoItem(editorRef.current);
    const isTodo = Boolean(todoItem);
    const listItem = !isTodo ? getSelectedListItem(editorRef.current) : null;
    const isList =
      !isTodo && (Boolean(listItem) || document.queryCommandState('insertUnorderedList'));

    const blockValue = (document.queryCommandValue('formatBlock') || '').toLowerCase();
    let block: ActiveFormats['block'] = 'p';
    if (!isTodo && !isList) {
      if (blockValue.includes('h1')) block = 'h1';
      else if (blockValue.includes('h2')) block = 'h2';
      else if (blockValue.includes('h3')) block = 'h3';
    }

    const anchorEl = anchor instanceof HTMLElement ? anchor : anchor.parentElement;
    let align: ActiveFormats['align'] = 'left';
    if (!isTodo && anchorEl && editorRef.current.contains(anchorEl)) {
      const computedAlign = window.getComputedStyle(anchorEl).textAlign;
      if (computedAlign === 'center' || computedAlign === '-webkit-center') {
        align = 'center';
      } else if (computedAlign === 'right' || computedAlign === '-webkit-right') {
        align = 'right';
      }
    }

    setActiveFormats({
      block,
      isTodo,
      isList,
      bold: document.queryCommandState('bold'),
      italic: document.queryCommandState('italic'),
      underline: document.queryCommandState('underline'),
      strikeThrough: document.queryCommandState('strikeThrough'),
      align,
    });
  }, [getSelectedTodoItem, getSelectedListItem]);

  useEffect(() => {
    const handleSelection = () => updateActiveFormats();
    document.addEventListener('selectionchange', handleSelection);
    return () => document.removeEventListener('selectionchange', handleSelection);
  }, [updateActiveFormats]);

  const pushHistorySnapshot = useCallback(
    (patch: Partial<EditorSnapshot>, burstKey?: HistoryBurstKey) => {
      if (!note) return;
      const stack = getOrInitHistory(note);
      const next: EditorSnapshot = {
        ...stack.present,
        ...patch,
      };
      if (areSnapshotsEqual(stack.present, next)) return;

      const now = Date.now();
      const canCoalesce =
        Boolean(burstKey) &&
        stack.lastBurstKey === burstKey &&
        stack.lastBurstTime !== undefined &&
        now - stack.lastBurstTime < 550 &&
        stack.past.length > 0;

      if (canCoalesce) {
        stack.present = next;
        stack.future = [];
        stack.lastBurstTime = now;
      } else {
        const nextPast = [...stack.past, stack.present];
        if (nextPast.length > MAX_HISTORY_STEPS) {
          nextPast.shift();
        }
        stack.past = nextPast;
        stack.present = next;
        stack.future = [];
        stack.lastBurstKey = burstKey;
        stack.lastBurstTime = burstKey ? now : undefined;
      }

      setHistoryFlags({
        canUndo: stack.past.length > 0,
        canRedo: stack.future.length > 0,
      });
    },
    [note, getOrInitHistory]
  );

  const applySnapshot = useCallback(
    (target: EditorSnapshot) => {
      if (!note) return;

      if (editorRef.current && editorRef.current.innerHTML !== target.contentHtml) {
        editorRef.current.innerHTML = target.contentHtml;
        if (document.activeElement === editorRef.current) {
          const sel = window.getSelection();
          if (sel) {
            const range = document.createRange();
            range.selectNodeContents(editorRef.current);
            range.collapse(false);
            sel.removeAllRanges();
            sel.addRange(range);
          }
        }
      }

      const noteChanged =
        note.title !== target.title ||
        note.contentHtml !== target.contentHtml ||
        note.color !== target.color ||
        (note.customColor || undefined) !== (target.customColor || undefined) ||
        (note.coverImage || undefined) !== (target.coverImage || undefined);

      if (noteChanged) {
        setCoverBroken(false);
        setSaveBadge('saving');
        onUpdateNote(note.id, {
          title: target.title,
          contentHtml: target.contentHtml,
          color: target.color,
          customColor: target.customColor,
          coverImage: target.coverImage,
        });
        window.setTimeout(() => setSaveBadge('saved'), 220);
      }

      requestAnimationFrame(() => updateActiveFormats());
    },
    [note, onUpdateNote, updateActiveFormats]
  );

  const handleUndo = useCallback(() => {
    if (!note || note.isTrashed) return;
    const stack = getOrInitHistory(note);
    if (stack.past.length === 0) return;

    const previous = stack.past[stack.past.length - 1];
    stack.future = [stack.present, ...stack.future];
    stack.past = stack.past.slice(0, -1);
    stack.present = previous;
    stack.lastBurstKey = undefined;
    stack.lastBurstTime = undefined;

    applySnapshot(previous);
    setHistoryFlags({
      canUndo: stack.past.length > 0,
      canRedo: stack.future.length > 0,
    });
  }, [note, getOrInitHistory, applySnapshot]);

  const handleRedo = useCallback(() => {
    if (!note || note.isTrashed) return;
    const stack = getOrInitHistory(note);
    if (stack.future.length === 0) return;

    const next = stack.future[0];
    stack.past = [...stack.past, stack.present];
    stack.future = stack.future.slice(1);
    stack.present = next;
    stack.lastBurstKey = undefined;
    stack.lastBurstTime = undefined;

    applySnapshot(next);
    setHistoryFlags({
      canUndo: stack.past.length > 0,
      canRedo: stack.future.length > 0,
    });
  }, [note, getOrInitHistory, applySnapshot]);

  const commitEditorHtml = useCallback(
    (discreteStep = false) => {
      if (!note || !editorRef.current) return;
      const cleaned = sanitizeHtml(editorRef.current.innerHTML);
      if (cleaned === note.contentHtml) return;
      const useBurst = !discreteStep && !breakNextBodyBurstRef.current;
      breakNextBodyBurstRef.current = false;
      pushHistorySnapshot({ contentHtml: cleaned }, useBurst ? 'body' : undefined);
      setSaveBadge('saving');
      onUpdateNote(note.id, { contentHtml: cleaned });
      window.setTimeout(() => setSaveBadge('saved'), 220);
    },
    [note, onUpdateNote, pushHistorySnapshot]
  );

  const handleExecCommand = (cmd: string, value?: string) => {
    if (!editorRef.current || !note || note.isTrashed || viewMode || isTitleFocused) return;
    if (cmd === 'justifyCenter' || cmd === 'justifyRight') {
      const sel = window.getSelection();
      const insideTodo = Boolean(getSelectedTodoItem(editorRef.current));
      const overlapsTodo = sel
        ? Array.from(editorRef.current.querySelectorAll('.note-todo-item')).some((el) =>
            sel.containsNode(el, true)
          )
        : false;
      if (insideTodo || overlapsTodo) return;
    }
    editorRef.current.focus();
    document.execCommand(cmd, false, value);

    if (cmd === 'justifyLeft' || cmd === 'justifyCenter' || cmd === 'justifyRight') {
      const targetAlign =
        cmd === 'justifyRight' ? 'right' : cmd === 'justifyCenter' ? 'center' : 'left';
      const sel = window.getSelection();
      const allLis = Array.from(editorRef.current.querySelectorAll('li'));
      const touchedLis = sel
        ? allLis.filter((li) => sel.containsNode(li, true))
        : [];
      const fallbackLi = getSelectedListItem(editorRef.current);
      const targetLis = touchedLis.length > 0 ? touchedLis : fallbackLi ? [fallbackLi] : [];

      targetLis.forEach((li) => {
        const listParent = li.parentElement;
        if (listParent && listParent.tagName === 'UL' && listParent.style.textAlign) {
          const parentAlign = listParent.style.textAlign;
          Array.from(listParent.children).forEach((child) => {
            if (child instanceof HTMLElement && !child.style.textAlign) {
              child.style.textAlign = parentAlign;
            }
          });
          listParent.style.textAlign = '';
        }
        li.style.textAlign = targetAlign;
        li.querySelectorAll('div[style*="text-align"]').forEach((d) => {
          if (d instanceof HTMLElement) d.style.textAlign = targetAlign;
        });
      });
    }

    updateActiveFormats();
    commitEditorHtml(true);
  };

  const handleFormatBlock = (tag: 'H1' | 'H2' | 'H3' | 'P') => {
    if (!editorRef.current || !note || note.isTrashed || viewMode || isTitleFocused) return;
    // Prohibit changing to heading while cursor is inside a checklist item or bullet list
    if (
      tag !== 'P' &&
      (getSelectedTodoItem(editorRef.current) ||
        getSelectedListItem(editorRef.current) ||
        document.queryCommandState('insertUnorderedList'))
    ) {
      return;
    }
    editorRef.current.focus();
    document.execCommand('formatBlock', false, `<${tag}>`);
    updateActiveFormats();
    commitEditorHtml(true);
  };

  const handleToggleBulletList = () => {
    if (!editorRef.current || !note || note.isTrashed || viewMode || isTitleFocused) return;
    editorRef.current.focus();

    const sel = window.getSelection();
    const existingTodo = getSelectedTodoItem(editorRef.current);

    // If converting from a todo item, turn it into a bullet list item cleanly
    if (existingTodo) {
      const ul = document.createElement('ul');
      const li = document.createElement('li');
      const textEl = existingTodo.querySelector('.note-todo-text');
      const contentText = textEl?.textContent?.trim() || '';
      if (textEl && contentText) {
        li.innerHTML = textEl.innerHTML;
      } else {
        li.innerHTML = '<br>';
      }
      ul.appendChild(li);
      existingTodo.replaceWith(ul);

      if (sel) {
        const range = document.createRange();
        range.selectNodeContents(li);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
      }
      updateActiveFormats();
      commitEditorHtml(true);
      return;
    }

    // Check if cursor/selection is currently inside bullet list item(s) -> toggle OFF cleanly while preserving alignment
    const allLis = Array.from(editorRef.current.querySelectorAll('li'));
    const touchedLis = sel ? allLis.filter((li) => sel.containsNode(li, true)) : [];
    const fallbackLi = getSelectedListItem(editorRef.current);
    const targetLis = touchedLis.length > 0 ? touchedLis : fallbackLi ? [fallbackLi] : [];

    if (targetLis.length > 0) {
      const targetSet = new Set(targetLis);
      const savedAnchorNode = sel?.anchorNode ?? null;
      const savedAnchorOffset = sel?.anchorOffset ?? 0;
      const savedFocusNode = sel?.focusNode ?? null;
      const savedFocusOffset = sel?.focusOffset ?? 0;
      const createdParagraphs: HTMLParagraphElement[] = [];

      const affectedLists = Array.from(
        new Set(
          targetLis
            .map((li) => li.parentElement)
            .filter((p): p is HTMLElement => Boolean(p && (p.tagName === 'UL' || p.tagName === 'OL')))
        )
      );

      affectedLists.forEach((listEl) => {
        const listAlign = listEl.style.textAlign || '';
        const listChildren = Array.from(listEl.children);
        const frag = document.createDocumentFragment();
        let currentSubList: HTMLElement | null = null;

        listChildren.forEach((child) => {
          if (targetSet.has(child as HTMLElement)) {
            currentSubList = null;
            const liEl = child as HTMLElement;
            const nestedAlignEl = liEl.querySelector('div[style*="text-align"]') as HTMLElement | null;
            const effectiveAlign = liEl.style.textAlign || nestedAlignEl?.style.textAlign || listAlign;

            const p = document.createElement('p');
            if (
              effectiveAlign === 'left' ||
              effectiveAlign === 'center' ||
              effectiveAlign === 'right'
            ) {
              p.style.textAlign = effectiveAlign;
            }

            while (liEl.firstChild) {
              const node = liEl.firstChild;
              if (
                node instanceof HTMLElement &&
                node.tagName === 'DIV' &&
                node.style.textAlign
              ) {
                while (node.firstChild) {
                  p.appendChild(node.firstChild);
                }
                node.remove();
              } else {
                p.appendChild(node);
              }
            }

            if (!p.hasChildNodes()) {
              p.innerHTML = '<br>';
            }

            createdParagraphs.push(p);
            frag.appendChild(p);
          } else {
            if (!currentSubList) {
              currentSubList = document.createElement(listEl.tagName.toLowerCase());
              frag.appendChild(currentSubList);
            }
            if (child instanceof HTMLElement && listAlign && !child.style.textAlign) {
              child.style.textAlign = listAlign;
            }
            currentSubList.appendChild(child);
          }
        });

        listEl.replaceWith(frag);
      });

      if (sel && createdParagraphs.length > 0) {
        try {
          if (
            savedAnchorNode &&
            savedFocusNode &&
            editorRef.current.contains(savedAnchorNode) &&
            editorRef.current.contains(savedFocusNode)
          ) {
            sel.setBaseAndExtent(
              savedAnchorNode,
              savedAnchorOffset,
              savedFocusNode,
              savedFocusOffset
            );
          } else {
            const firstP = createdParagraphs[0];
            const range = document.createRange();
            range.selectNodeContents(firstP);
            range.collapse(false);
            sel.removeAllRanges();
            sel.addRange(range);
          }
        } catch {
          const firstP = createdParagraphs[0];
          const range = document.createRange();
          range.selectNodeContents(firstP);
          range.collapse(false);
          sel.removeAllRanges();
          sel.addRange(range);
        }
      }

      updateActiveFormats();
      commitEditorHtml(true);
      return;
    }

    // Turning ON bullet list: capture alignment before execCommand
    let initialAlign: ActiveFormats['align'] = 'left';
    if (sel && sel.rangeCount > 0 && sel.anchorNode && editorRef.current.contains(sel.anchorNode)) {
      const anchorEl =
        sel.anchorNode instanceof HTMLElement ? sel.anchorNode : sel.anchorNode.parentElement;
      if (anchorEl && editorRef.current.contains(anchorEl)) {
        const computedAlign = window.getComputedStyle(anchorEl).textAlign;
        if (computedAlign === 'center' || computedAlign === '-webkit-center') {
          initialAlign = 'center';
        } else if (computedAlign === 'right' || computedAlign === '-webkit-right') {
          initialAlign = 'right';
        }
      }

      const headingEl = anchorEl?.closest('h1, h2, h3') as HTMLElement | null;
      if (headingEl && editorRef.current.contains(headingEl)) {
        document.execCommand('formatBlock', false, '<P>');
      }
    }

    document.execCommand('insertUnorderedList');

    // Ensure no heading tags remain inside any <li> element
    editorRef.current.querySelectorAll('li h1, li h2, li h3').forEach((h) => {
      const frag = document.createDocumentFragment();
      while (h.firstChild) frag.appendChild(h.firstChild);
      h.replaceWith(frag);
    });

    if (initialAlign !== 'left') {
      const nextSel = window.getSelection();
      const newLis = Array.from(editorRef.current.querySelectorAll('li'));
      const touchedNew = nextSel ? newLis.filter((li) => nextSel.containsNode(li, true)) : [];
      const fallbackNew = getSelectedListItem(editorRef.current);
      const createdLis = touchedNew.length > 0 ? touchedNew : fallbackNew ? [fallbackNew] : [];
      createdLis.forEach((li) => {
        li.style.textAlign = initialAlign;
      });
    }

    updateActiveFormats();
    commitEditorHtml(true);
  };

  const handleInsertChecklist = () => {
    if (!editorRef.current || !note || note.isTrashed || viewMode || isTitleFocused) return;
    editorRef.current.focus();

    const sel = window.getSelection();
    const existingTodo = getSelectedTodoItem(editorRef.current);

    // 1. Toggle OFF: convert current checklist item back to normal paragraph
    if (existingTodo) {
      const p = document.createElement('p');
      const textEl = existingTodo.querySelector('.note-todo-text');
      const contentText = textEl?.textContent?.trim() || '';
      if (textEl && contentText) {
        p.innerHTML = textEl.innerHTML;
      } else {
        p.innerHTML = '<br>';
      }
      existingTodo.replaceWith(p);

      if (sel) {
        const range = document.createRange();
        range.selectNodeContents(p);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
      }
      updateActiveFormats();
      commitEditorHtml(true);
      return;
    }

    // 2. Toggle ON: convert current block (including H1/H2/H3) into a checklist item and strip heading
    const buildTodoItem = (innerHtml: string, selectAllPlaceholder = false) => {
      const item = document.createElement('div');
      item.className = 'note-todo-item';
      item.setAttribute('data-checked', 'false');

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'note-todo-checkbox';

      const span = document.createElement('span');
      span.className = 'note-todo-text';
      if (innerHtml && innerHtml !== '<br>') {
        span.innerHTML = innerHtml;
        // Strip any nested heading tags and non-left text alignment inside the todo text
        span.querySelectorAll('h1, h2, h3').forEach((h) => {
          const frag = document.createDocumentFragment();
          while (h.firstChild) frag.appendChild(h.firstChild);
          h.replaceWith(frag);
        });
        span.querySelectorAll('[style*="text-align"]').forEach((el) => {
          if (el instanceof HTMLElement) {
            el.style.textAlign = '';
          }
        });
      } else {
        span.textContent = 'Việc cần làm...';
      }

      item.appendChild(checkbox);
      item.appendChild(span);

      return { item, span, selectAllPlaceholder };
    };

    if (sel && sel.rangeCount > 0 && sel.anchorNode && editorRef.current.contains(sel.anchorNode)) {
      const anchor = sel.anchorNode;
      const anchorEl = anchor instanceof HTMLElement ? anchor : anchor.parentElement;
      const blockEl = anchorEl?.closest('h1, h2, h3, p, div, li, blockquote') as HTMLElement | null;

      if (blockEl && blockEl !== editorRef.current && editorRef.current.contains(blockEl)) {
        const rawText = (blockEl.textContent || '').trim();
        const isEmpty = rawText.length === 0;
        const { item, span } = buildTodoItem(isEmpty ? '' : blockEl.innerHTML, isEmpty);

        // If inside a UL/OL list item, move out or replace list item cleanly
        if (blockEl.tagName === 'LI' && blockEl.parentElement) {
          const listParent = blockEl.parentElement;
          blockEl.remove();
          listParent.after(item);
          if (listParent.children.length === 0) listParent.remove();
        } else {
          blockEl.replaceWith(item);
        }

        const nextRange = document.createRange();
        nextRange.selectNodeContents(span);
        if (!isEmpty) nextRange.collapse(false);
        sel.removeAllRanges();
        sel.addRange(nextRange);

        updateActiveFormats();
        commitEditorHtml(true);
        return;
      }

      // Loose text node directly inside editorRef without a block wrapper
      if (anchor.nodeType === Node.TEXT_NODE && anchor.parentElement === editorRef.current) {
        const textVal = (anchor.textContent || '').trim();
        const { item, span } = buildTodoItem(textVal ? anchor.textContent || '' : '', !textVal);
        editorRef.current.replaceChild(item, anchor);
        const nextRange = document.createRange();
        nextRange.selectNodeContents(span);
        if (textVal) nextRange.collapse(false);
        sel.removeAllRanges();
        sel.addRange(nextRange);

        updateActiveFormats();
        commitEditorHtml(true);
        return;
      }
    }

    // Fallback: empty editor
    const { item, span } = buildTodoItem('', true);
    editorRef.current.appendChild(item);
    if (sel) {
      const nextRange = document.createRange();
      nextRange.selectNodeContents(span);
      sel.removeAllRanges();
      sel.addRange(nextRange);
    }
    updateActiveFormats();
    commitEditorHtml(true);
  };

  const handleInsertImage = (src: string) => {
    if (!note || note.isTrashed || viewMode) return;
    setCoverBroken(false);
    pushHistorySnapshot({ coverImage: src });
    onUpdateNote(note.id, { coverImage: src });
  };

  const handleRemoveNoteImage = () => {
    if (!note || note.isTrashed || viewMode) return;
    setCoverBroken(false);
    pushHistorySnapshot({ coverImage: undefined });
    onUpdateNote(note.id, { coverImage: undefined });
  };

  const handleSelectColor = (c: NoteColor) => {
    if (!note || note.isTrashed) return;
    pushHistorySnapshot({ color: c, customColor: undefined });
    onUpdateNote(note.id, { color: c, customColor: undefined });
  };

  const handleChangeCustomColor = (hex?: string) => {
    if (!note || note.isTrashed) return;
    pushHistorySnapshot({ customColor: hex }, hex ? 'color' : undefined);
    onUpdateNote(note.id, { customColor: hex });
  };

  const handleEditorPaste = async (e: React.ClipboardEvent<HTMLDivElement>) => {
    if (!note || note.isTrashed || viewMode) return;
    const files = Array.from(e.clipboardData.files || []);
    const imageFile = files.find((f) => f.type.startsWith('image/'));
    if (imageFile) {
      e.preventDefault();
      try {
        const dataUrl = await compressImageFile(imageFile, 1400);
        handleInsertImage(dataUrl);
      } catch {
        // ignore invalid image paste
      }
    }
  };

  const handleEditorClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'checkbox') {
      if (!note || note.isTrashed || viewMode) {
        e.preventDefault();
        return;
      }
      const checkbox = target as HTMLInputElement;
      const parent = checkbox.closest('.note-todo-item');
      if (parent) {
        if (checkbox.checked) {
          checkbox.setAttribute('checked', 'checked');
          parent.setAttribute('data-checked', 'true');
        } else {
          checkbox.removeAttribute('checked');
          parent.setAttribute('data-checked', 'false');
        }
        commitEditorHtml(true);
      }
    }
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const lower = e.key.toLowerCase();
      if (lower === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (lower === 'y' || (lower === 'z' && e.shiftKey)) {
        e.preventDefault();
        handleRedo();
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const node = sel.anchorNode;
      const todoItem =
        node instanceof HTMLElement
          ? node.closest('.note-todo-item')
          : node?.parentElement?.closest('.note-todo-item');
      if (todoItem && editorRef.current?.contains(todoItem)) {
        e.preventDefault();
        const textContent = todoItem.querySelector('.note-todo-text')?.textContent?.trim() || '';
        if (!textContent) {
          const p = document.createElement('p');
          p.innerHTML = '<br>';
          todoItem.replaceWith(p);
          const range = document.createRange();
          range.setStart(p, 0);
          range.collapse(true);
          sel.removeAllRanges();
          sel.addRange(range);
        } else {
          const nextItem = document.createElement('div');
          nextItem.className = 'note-todo-item';
          nextItem.setAttribute('data-checked', 'false');
          const cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.className = 'note-todo-checkbox';
          const sp = document.createElement('span');
          sp.className = 'note-todo-text';
          sp.innerHTML = '&nbsp;';
          nextItem.appendChild(cb);
          nextItem.appendChild(sp);
          todoItem.after(nextItem);
          const range = document.createRange();
          range.selectNodeContents(sp);
          range.collapse(false);
          sel.removeAllRanges();
          sel.addRange(range);
        }
        updateActiveFormats();
        commitEditorHtml(true);
        return;
      }
      breakNextBodyBurstRef.current = true;
    }
  };

  const handleShortcutKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (!note || note.isTrashed) return;
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') &&
      target !== titleInputRef.current
    ) {
      return;
    }
    const lower = e.key.toLowerCase();
    if (lower === 'z' && !e.shiftKey) {
      e.preventDefault();
      handleUndo();
    } else if (lower === 'y' || (lower === 'z' && e.shiftKey)) {
      e.preventDefault();
      handleRedo();
    }
  };

  const handleExportMarkdown = () => {
    if (!note || isNoteEmpty(note)) return;
    const attachedLabelNames = labels
      .filter((l) => note.labelIds.includes(l.id))
      .map((l) => l.name);
    const md = noteToMarkdown(note, attachedLabelNames);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = (note.title.trim() || 'ghi-chu').replace(/[^\p{L}\p{N}\-_ ]+/gu, '');
    a.href = url;
    a.download = `${safeName || 'ghi-chu'}.md`;
    a.click();
    URL.revokeObjectURL(url);
    setMenuOpen(false);
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!note) return;
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 1400);
      handleInsertImage(dataUrl);
      setCoverModalOpen(false);
    } finally {
      if (coverFileInputRef.current) coverFileInputRef.current.value = '';
    }
  };

  const attachedLabels = useMemo(() => {
    if (!note) return [];
    return labels.filter((l) => note.labelIds.includes(l.id));
  }, [labels, note]);

  const lineCount = useMemo(() => {
    if (!note) return 0;
    return countLines(note.contentHtml);
  }, [note?.contentHtml]);

  const isEmpty = note ? isNoteEmpty(note) : true;
  const archiveDisabled = Boolean(note && !note.isArchived && isEmpty);

  useLayoutEffect(() => {
    const groupEl = leftMetaGroupRef.current;
    const metaEl = metaTextRef.current;
    const fullEl = fullMetaMeasureRef.current;
    const statusEl = statusMetaMeasureRef.current;
    if (!note || !groupEl || !metaEl || !fullEl || !statusEl) return;

    const updateVisibility = () => {
      // Header has 12px gap-3 before right actions; require >= 12px extra (>= 24px total clearance)
      const availableForMeta = groupEl.clientWidth - metaEl.offsetLeft - 12;
      const fitsFull = fullEl.offsetWidth <= availableForMeta;
      const fitsStatus = fitsFull || statusEl.offsetWidth <= availableForMeta;
      setShowFullDates((prev) => (prev === fitsFull ? prev : fitsFull));
      setShowSaveStatus((prev) => (prev === fitsStatus ? prev : fitsStatus));
    };

    updateVisibility();

    const observer = new ResizeObserver(() => {
      updateVisibility();
    });
    observer.observe(groupEl);
    observer.observe(fullEl);
    observer.observe(statusEl);

    return () => observer.disconnect();
  }, [note?.id, lineCount, saveBadge, note?.createdAt, note?.updatedAt, note?.isTrashed, listCollapsed, zoom]);

  useLayoutEffect(() => {
    const textareaEl = titleInputRef.current;
    const mirrorEl = titleMirrorRef.current;
    if (!note || !textareaEl || !mirrorEl) return;

    const updateTitleWrap = () => {
      const wrappedHeight = mirrorEl.scrollHeight;
      const availableHeight = textareaEl.clientHeight;
      const fits = wrappedHeight <= availableHeight + 2;
      setShouldWrapTitle((prev) => (prev === fits ? prev : fits));
    };

    updateTitleWrap();

    const observer = new ResizeObserver(() => {
      updateTitleWrap();
    });
    observer.observe(textareaEl);
    observer.observe(mirrorEl);
    return () => observer.disconnect();
  }, [note?.id, note?.title, zoom, listCollapsed]);

  useLayoutEffect(() => {
    const canvasEl = canvasRef.current;
    const innerEl = canvasInnerRef.current;
    if (!note || !canvasEl || !innerEl) return;

    const updateZoomedSheetWidth = () => {
      const style = window.getComputedStyle(innerEl);
      const padX = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
      const available = Math.max(0, canvasEl.clientWidth - padX);
      const nextWidth = Math.max(220, Math.min(780, Math.floor(available)));
      setZoomedSheetWidth((prev) => (prev === nextWidth ? prev : nextWidth));
    };

    updateZoomedSheetWidth();

    const observer = new ResizeObserver(() => {
      updateZoomedSheetWidth();
    });
    observer.observe(canvasEl);
    return () => observer.disconnect();
  }, [note?.id, zoom, listCollapsed]);

  if (!note) {
    return (
      <main className="flex-1 flex flex-col h-full bg-[#ECEEF2] dark:bg-[#111216]">
        <EditorToolbar
          activeFormats={activeFormats}
          onFormatBlock={handleFormatBlock}
          onExecCommand={handleExecCommand}
          onToggleBulletList={handleToggleBulletList}
          onInsertChecklist={handleInsertChecklist}
          onInsertImage={handleInsertImage}
          zoom={zoom}
          onZoomChange={onZoomChange}
          noteColor="default"
          onColorChange={() => {}}
          onCustomColorChange={() => {}}
          onUndo={handleUndo}
          onRedo={handleRedo}
          canUndo={false}
          canRedo={false}
          disabled
        />
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          {listCollapsed && (
            <button
              type="button"
              onClick={onExpandList}
              className="mb-6 inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <Menu className="w-4 h-4" />
              <span>Hiện danh sách ghi chú</span>
            </button>
          )}
          <div className="max-w-sm space-y-3">
            {isTrashView ? (
              <>
                <h3 className="text-[20px] font-bold text-slate-800 dark:text-slate-100">
                  Không có ghi chú nào trong thùng rác
                </h3>
                <p className="text-[14px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Những ghi chú bạn đã xóa sẽ nằm ở đây. Bạn có thể mở lại để khôi phục hoặc xóa
                  vĩnh viễn khi cần.
                </p>
              </>
            ) : (
              <>
                <h3 className="text-[20px] font-bold text-slate-800 dark:text-slate-100">
                  Chọn hoặc tạo một ghi chú
                </h3>
                <p className="text-[14px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Mọi ghi chú của bạn được lưu trực tiếp trên trình duyệt này. Chọn một ghi chú bên
                  trái hoặc bắt đầu trang mới.
                </p>
                <button
                  type="button"
                  onClick={onCreateNote}
                  className="mt-2 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#7C5CE6] hover:bg-[#6A48D8] text-white text-[13.5px] font-semibold transition-colors"
                >
                  <span>Tạo ghi chú mới</span>
                </button>
              </>
            )}
          </div>
        </div>
      </main>
    );
  }

  const sheetTheme = NOTE_COLOR_THEMES[note.color] || NOTE_COLOR_THEMES.default;
  const customSurface = getCustomNoteSurface(note.customColor);
  const activeBgPreview =
    note.customColor || NOTE_COLOR_THEMES[note.color]?.previewHex || '#FFFFFF';

  return (
    <main
      onKeyDown={handleShortcutKeyDown}
      className="flex-1 flex flex-col h-full min-w-0 bg-[#ECEEF2] dark:bg-[#111216]"
    >
      {/* Formatting Toolbar */}
      <EditorToolbar
        activeFormats={activeFormats}
        onFormatBlock={handleFormatBlock}
        onExecCommand={handleExecCommand}
        onToggleBulletList={handleToggleBulletList}
        onInsertChecklist={handleInsertChecklist}
        onInsertImage={handleInsertImage}
        hasImage={Boolean(note.coverImage && !coverBroken)}
        onRemoveImage={handleRemoveNoteImage}
        zoom={zoom}
        onZoomChange={onZoomChange}
        noteColor={note.color}
        customColor={note.customColor}
        onColorChange={handleSelectColor}
        onCustomColorChange={handleChangeCustomColor}
        onUndo={handleUndo}
        onRedo={handleRedo}
        canUndo={historyFlags.canUndo}
        canRedo={historyFlags.canRedo}
        disabled={note.isTrashed}
        titleFocused={isTitleFocused}
        viewMode={viewMode}
      />

      {/* Scrollable Canvas */}
      <div
        ref={canvasRef}
        className={`flex-1 flex flex-col overflow-y-auto thin-scrollbar ${
          zoom > 100 ? 'overflow-x-auto items-start' : 'overflow-x-hidden'
        }`}
      >
        <div
          ref={canvasInnerRef}
          className={`flex-1 shrink-0 flex flex-col px-3 sm:px-6 md:px-10 py-5 md:py-7 ${
            zoom > 100 ? 'min-w-full w-fit' : 'w-full'
          }`}
        >
          <div
            className={`mx-auto flex-auto rounded-xl border shadow-xs transition-colors duration-150 ${
              zoom > 100 ? '' : 'w-full max-w-[780px]'
            } ${
              customSurface.style ? customSurface.toneClass : sheetTheme.sheetClass
            }`}
            style={{
              ...(customSurface.style || {}),
              ...(zoom !== 100 ? { zoom: zoom / 100 } : {}),
              ...(zoom > 100 && zoomedSheetWidth ? { width: `${zoomedSheetWidth}px` } : {}),
            }}
          >
          {/* Archive Banner */}
          {note.isArchived && !note.isTrashed && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 bg-slate-900/[0.04] border-b border-slate-900/10 rounded-t-xl dark:bg-white/[0.05] dark:border-white/10 text-[13px]">
              <div className="flex items-center gap-2.5">
                {onBackFromArchive && (
                  <button
                    type="button"
                    onClick={onBackFromArchive}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium text-[12px] dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Quay lại Lưu trữ</span>
                  </button>
                )}
                <span className="opacity-80">Ghi chú này đang nằm trong mục Lưu trữ.</span>
              </div>
              <button
                type="button"
                onClick={() => onUpdateNote(note.id, { isArchived: false })}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-800 hover:bg-slate-50 font-medium text-[12px] dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <ArchiveRestore className="w-3.5 h-3.5 text-[#7C5CE6]" />
                <span>Bỏ lưu trữ</span>
              </button>
            </div>
          )}

          {/* Trash Banner */}
          {note.isTrashed && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 bg-rose-50 border-b border-rose-200/80 text-rose-800 rounded-t-xl dark:bg-rose-950/40 dark:border-rose-900/60 dark:text-rose-200 text-[13px]">
              <span>Ghi chú này đang nằm trong thùng rác.</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTrashConfirmAction('restore')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-rose-200 text-slate-800 hover:bg-slate-50 font-medium text-[12px] dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Khôi phục</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTrashConfirmAction('delete')}
                  className="px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-semibold text-[12px]"
                >
                  Xóa vĩnh viễn
                </button>
              </div>
            </div>
          )}

          {/* Sheet Top Header Bar */}
          <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-slate-900/10 dark:border-white/10">
            <div
              ref={leftMetaGroupRef}
              className="relative flex items-center gap-2 flex-1 min-w-0 overflow-hidden"
            >
              <button
                type="button"
                onClick={onBackFromArchive || onBackToListMobile}
                className="md:hidden shrink-0 inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-600 hover:bg-slate-900/[0.06] dark:text-slate-300 dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
                title={onBackFromArchive ? 'Quay lại Lưu trữ' : 'Quay lại danh sách'}
                aria-label={onBackFromArchive ? 'Quay lại Lưu trữ' : 'Quay lại danh sách'}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>

              {listCollapsed && (
                <button
                  type="button"
                  onClick={onExpandList}
                  className="hidden md:inline-flex shrink-0 items-center justify-center w-7 h-7 rounded-lg border border-slate-200/80 bg-white/80 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  title="Hiện danh sách ghi chú"
                  aria-label="Hiện danh sách ghi chú"
                >
                  <Menu className="w-4 h-4" />
                </button>
              )}

              <div
                ref={metaTextRef}
                onCopy={(e) => e.preventDefault()}
                className="flex items-center gap-x-2 text-[12px] text-slate-400 dark:text-slate-500 tabular-nums whitespace-nowrap shrink-0 select-none cursor-default"
              >
                <span className="whitespace-nowrap">{lineCount} dòng</span>
                {showSaveStatus && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="whitespace-nowrap">
                      {saveBadge === 'saving' ? 'Đang lưu...' : 'Đã lưu cục bộ'}
                    </span>
                  </>
                )}
                {showFullDates && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      className="whitespace-nowrap"
                      title={`Ngày tạo: ${formatFullDateTime(note.createdAt)}`}
                    >
                      Tạo: {formatNumericDate(note.createdAt)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className="whitespace-nowrap"
                      title={`Chỉnh sửa lần cuối: ${formatFullDateTime(note.updatedAt)}`}
                    >
                      Sửa: {formatNumericDate(note.updatedAt)}
                    </span>
                  </>
                )}
              </div>

              {/* Hidden single-line measurers to prevent layout oscillation */}
              <div
                ref={fullMetaMeasureRef}
                aria-hidden="true"
                className="invisible pointer-events-none select-none absolute left-0 top-0 flex items-center gap-x-2 text-[12px] tabular-nums whitespace-nowrap"
              >
                <span>{lineCount} dòng</span>
                <span>·</span>
                <span>{saveBadge === 'saving' ? 'Đang lưu...' : 'Đã lưu cục bộ'}</span>
                <span>·</span>
                <span>Tạo: {formatNumericDate(note.createdAt)}</span>
                <span>·</span>
                <span>Sửa: {formatNumericDate(note.updatedAt)}</span>
              </div>
              <div
                ref={statusMetaMeasureRef}
                aria-hidden="true"
                className="invisible pointer-events-none select-none absolute left-0 top-0 flex items-center gap-x-2 text-[12px] tabular-nums whitespace-nowrap"
              >
                <span>{lineCount} dòng</span>
                <span>·</span>
                <span>{saveBadge === 'saving' ? 'Đang lưu...' : 'Đã lưu cục bộ'}</span>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {!note.isTrashed && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setSheetColorOpen((prev) => !prev);
                      setMenuOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[12px] font-medium text-slate-600 hover:bg-slate-900/5 dark:text-slate-300 dark:hover:bg-white/10 transition-colors"
                    title="Đổi màu nền ghi chú"
                    aria-label="Đổi màu nền ghi chú"
                  >
                    <Palette className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Màu nền</span>
                    <span
                      className="w-3 h-3 rounded-full border border-slate-300 dark:border-slate-500 shrink-0"
                      style={{ backgroundColor: activeBgPreview }}
                      aria-hidden="true"
                    />
                  </button>

                  {sheetColorOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-20"
                        onClick={() => setSheetColorOpen(false)}
                        aria-hidden="true"
                      />
                      <div className="absolute right-0 mt-1.5 z-30 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-[#1E2028] space-y-3 text-slate-900 dark:text-slate-100">
                        <div className="flex items-center justify-between">
                          <span className="text-[12.5px] font-semibold">Màu nền ghi chú</span>
                          {(note.color !== 'default' || note.customColor) && (
                            <button
                              type="button"
                              onClick={() => handleSelectColor('default')}
                              className="inline-flex items-center gap-1 text-[11.5px] text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Mặc định</span>
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-4 gap-2">
                          {(Object.keys(NOTE_COLOR_THEMES) as NoteColor[]).map((cKey) => {
                            const c = NOTE_COLOR_THEMES[cKey];
                            const selected = !note.customColor && note.color === cKey;
                            return (
                              <button
                                key={cKey}
                                type="button"
                                onClick={() => {
                                  handleSelectColor(cKey);
                                  setSheetColorOpen(false);
                                }}
                                className={`group flex flex-col items-center gap-1 p-1.5 rounded-lg transition-colors ${
                                  selected
                                    ? 'bg-[#EAE4FA]/70 dark:bg-[#2B2444]/80'
                                    : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                                title={c.name}
                              >
                                <span
                                  className={`w-7 h-7 rounded-full border flex items-center justify-center transition-transform ${c.swatchClass} ${
                                    selected
                                      ? 'ring-2 ring-[#7C5CE6] ring-offset-1 dark:ring-offset-[#1E2028]'
                                      : 'group-hover:scale-105'
                                  }`}
                                >
                                  {selected && (
                                    <Check className="w-3.5 h-3.5 text-[#5B3FD4] dark:text-[#C8B9FA]" />
                                  )}
                                </span>
                                <span className="text-[10.5px] text-slate-600 dark:text-slate-300 truncate max-w-full">
                                  {c.name.split(' ')[0]}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                          <label className="flex items-center gap-2 text-[12px] font-medium cursor-pointer">
                            <input
                              type="color"
                              value={activeBgPreview}
                              onChange={(e) => handleChangeCustomColor(e.target.value)}
                              className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent p-0"
                            />
                            <span>Chọn màu tùy ý</span>
                          </label>
                          {note.customColor && (
                            <span className="text-[11px] font-mono-tabular uppercase text-slate-500 dark:text-slate-400">
                              {note.customColor}
                            </span>
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {!note.isTrashed && (
                <button
                  type="button"
                  onClick={() => {
                    const next = !viewMode;
                    setViewModeByNoteId((prev) => ({ ...prev, [note.id]: next }));
                    if (next) {
                      setIsTitleFocused(false);
                      if (
                        document.activeElement === titleInputRef.current ||
                        document.activeElement === editorRef.current
                      ) {
                        (document.activeElement as HTMLElement).blur();
                      }
                    }
                  }}
                  aria-pressed={viewMode}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    viewMode
                      ? 'bg-[#EAE4FA] text-[#5B3FD4] dark:bg-[#2B2444] dark:text-[#C8B9FA]'
                      : 'text-slate-500 hover:bg-slate-900/5 dark:text-slate-400 dark:hover:bg-white/10'
                  }`}
                  title={
                    viewMode
                      ? 'Chế độ xem đang bật — Nhấn để quay lại chỉnh sửa'
                      : 'Bật chế độ xem'
                  }
                  aria-label={viewMode ? 'Tắt chế độ xem' : 'Bật chế độ xem'}
                >
                  <Eye className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => onUpdateNote(note.id, { isFavorite: !note.isFavorite })}
                className={`p-1.5 rounded-lg transition-colors ${
                  note.isFavorite
                    ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                    : 'text-slate-500 hover:bg-slate-900/5 dark:text-slate-400 dark:hover:bg-white/10'
                }`}
                title={note.isFavorite ? 'Bỏ ưa thích' : 'Thêm vào ưa thích'}
                aria-label="Đánh dấu ưa thích"
              >
                <Star className="w-4 h-4" fill={note.isFavorite ? 'currentColor' : 'none'} />
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen((prev) => !prev);
                    setSheetColorOpen(false);
                  }}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-900/5 dark:text-slate-400 dark:hover:bg-white/10 transition-colors"
                  title="Tùy chọn ghi chú"
                  aria-label="Tùy chọn ghi chú"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>

                {menuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-20"
                      onClick={() => setMenuOpen(false)}
                      aria-hidden="true"
                    />
                    <div className="absolute right-0 mt-1.5 z-30 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-[#1E2028] space-y-0.5 text-[13px]">
                      <button
                        type="button"
                        onClick={() => {
                          setCoverModalOpen(true);
                          setMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <ImagePlus className="w-4 h-4 text-slate-500" />
                        <span>{note.coverImage ? 'Đổi ảnh bìa' : 'Thêm ảnh bìa'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={archiveDisabled}
                        onClick={() => {
                          if (archiveDisabled) return;
                          onUpdateNote(note.id, { isArchived: !note.isArchived });
                          setMenuOpen(false);
                        }}
                        title={archiveDisabled ? 'Nhập nội dung trước khi lưu trữ' : undefined}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg enabled:text-slate-700 enabled:hover:bg-slate-100 dark:enabled:text-slate-200 dark:enabled:hover:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500 disabled:cursor-default disabled:select-none"
                      >
                        {note.isArchived ? (
                          <ArchiveRestore className="w-4 h-4 shrink-0 text-slate-500" />
                        ) : (
                          <Archive className="w-4 h-4 shrink-0 opacity-80" />
                        )}
                        <span>{note.isArchived ? 'Bỏ lưu trữ' : 'Lưu trữ ghi chú'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isEmpty}
                        onClick={() => {
                          if (isEmpty) return;
                          onDuplicateNote(note.id);
                          setMenuOpen(false);
                        }}
                        title={isEmpty ? 'Nhập nội dung trước khi nhân bản' : undefined}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg enabled:text-slate-700 enabled:hover:bg-slate-100 dark:enabled:text-slate-200 dark:enabled:hover:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500 disabled:cursor-default disabled:select-none"
                      >
                        <Copy className="w-4 h-4 shrink-0 opacity-80" />
                        <span>Nhân bản ghi chú</span>
                      </button>

                      <button
                        type="button"
                        disabled={isEmpty}
                        onClick={handleExportMarkdown}
                        title={isEmpty ? 'Nhập nội dung trước khi xuất Markdown' : undefined}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg enabled:text-slate-700 enabled:hover:bg-slate-100 dark:enabled:text-slate-200 dark:enabled:hover:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500 disabled:cursor-default disabled:select-none"
                      >
                        <Download className="w-4 h-4 shrink-0 opacity-80" />
                        <span>Xuất Markdown (.md)</span>
                      </button>

                      <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                      <div
                        onCopy={(e) => e.preventDefault()}
                        className="px-2.5 py-1 space-y-0.5 text-[11px] text-slate-400 tabular-nums select-none cursor-default"
                      >
                        {!showFullDates && (
                          <div title={`Ngày tạo: ${formatFullDateTime(note.createdAt)}`}>
                            Tạo: {formatNumericDate(note.createdAt)}
                          </div>
                        )}
                        <div>Sửa lần cuối: {formatFullDateTime(note.updatedAt)}</div>
                      </div>

                      {!note.isTrashed &&
                        (note.isFavorite ? (
                          <div
                            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-slate-400 dark:text-slate-500 cursor-default select-none"
                            title="Bỏ ưa thích trước khi xóa ghi chú"
                          >
                            <Trash2 className="w-4 h-4 shrink-0" />
                            <div className="min-w-0 leading-tight">
                              <div className="text-[12.5px]">Chuyển vào thùng rác</div>
                              <div className="text-[10.5px] opacity-80">Bỏ ưa thích để xóa</div>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isEmpty}
                            onClick={() => {
                              if (isEmpty) return;
                              onTrashNote(note.id);
                              setMenuOpen(false);
                            }}
                            title={isEmpty ? 'Nhập nội dung trước khi chuyển vào thùng rác' : undefined}
                            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg enabled:text-rose-600 enabled:hover:bg-rose-50 dark:enabled:text-rose-400 dark:enabled:hover:bg-rose-950/40 disabled:text-slate-400 dark:disabled:text-slate-500 disabled:cursor-default disabled:select-none"
                          >
                            <Trash2 className="w-4 h-4 shrink-0" />
                            <span>Chuyển vào thùng rác</span>
                          </button>
                        ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Optional Cover Banner */}
          {note.coverImage && !coverBroken && (
            <div className="relative group w-full overflow-hidden bg-slate-950/[0.04] dark:bg-white/[0.05]">
              <img
                src={note.coverImage}
                alt={note.title || 'Ảnh bìa ghi chú'}
                referrerPolicy="no-referrer"
                onError={() => setCoverBroken(true)}
                className="w-full h-auto block"
              />
              {!note.isTrashed && !viewMode && (
                <div className="absolute bottom-3 right-3 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150">
                  <button
                    type="button"
                    onClick={() => setCoverModalOpen(true)}
                    className="px-2.5 py-1 rounded-lg bg-slate-900/75 hover:bg-slate-900 text-white text-[12px] font-medium backdrop-blur-xs"
                  >
                    Đổi ảnh bìa
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveNoteImage}
                    className="px-2.5 py-1 rounded-lg bg-slate-900/75 hover:bg-rose-600 text-white text-[12px] font-medium backdrop-blur-xs"
                  >
                    Gỡ ảnh
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Document Body */}
          <div className="px-6 sm:px-10 py-7 space-y-5">
            {/* Vertically-resizable borderless Title Textarea + live #/80 counter below */}
            <div className="space-y-1">
              <div className="relative w-full">
                <div
                  ref={titleMirrorRef}
                  aria-hidden="true"
                  className="invisible pointer-events-none select-none absolute inset-x-0 top-0 -z-10 w-full border-0 p-0 pb-1 text-[26px] sm:text-[30px] font-bold leading-snug tracking-tight whitespace-pre-wrap break-words"
                >
                  {note.title
                    ? `${note.title}${note.title.endsWith('\n') ? ' ' : ''}`
                    : 'Nhập tiêu đề...'}
                </div>
                <textarea
                  ref={titleInputRef}
                  rows={1}
                  wrap={shouldWrapTitle ? 'soft' : 'off'}
                  spellCheck={false}
                  maxLength={80}
                  readOnly={note.isTrashed || viewMode}
                  value={note.title}
                  onFocus={() => {
                    if (!note.isTrashed && !viewMode) setIsTitleFocused(true);
                  }}
                  onBlur={() => setIsTitleFocused(false)}
                  onChange={(e) => {
                    if (note.isTrashed || viewMode) return;
                    const val = e.target.value.slice(0, 80);
                    pushHistorySnapshot({ title: val }, 'title');
                    onUpdateNote(note.id, { title: val });
                  }}
                  placeholder="Nhập tiêu đề..."
                  className={`note-title-textarea block w-full border-0 bg-transparent p-0 pb-1 text-[26px] sm:text-[30px] font-bold leading-snug tracking-tight text-slate-900 placeholder:text-slate-300 focus:outline-none dark:text-white dark:placeholder:text-slate-600 min-h-[50px] max-h-[168px] overflow-y-hidden thin-scrollbar ${
                    shouldWrapTitle
                      ? 'whitespace-pre-wrap break-words overflow-x-hidden'
                      : 'whitespace-pre overflow-x-auto'
                  } ${note.isTrashed || viewMode ? 'resize-none' : 'resize-y'}`}
                />
              </div>
              <div className="flex items-center">
                <span
                  className={`text-[12px] font-medium tabular-nums whitespace-nowrap select-none ${
                    note.title.length >= 80
                      ? 'text-amber-600 dark:text-amber-400'
                      : customSurface.style
                        ? 'note-meta-muted opacity-75'
                        : 'text-slate-400 dark:text-slate-500'
                  }`}
                  title="Độ dài tiêu đề tối đa 80 ký tự"
                >
                  {note.title.length}/80
                </span>
              </div>
            </div>

            {/* Tags Row */}
            <div className="relative flex flex-wrap items-center gap-2">
              {!note.isTrashed && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setTagPopoverOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-100/70 hover:bg-slate-200/70 text-[12px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Tag className="w-3.5 h-3.5" />
                    <span>Thêm nhãn</span>
                  </button>

                  {tagPopoverOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-20"
                        onClick={() => setTagPopoverOpen(false)}
                        aria-hidden="true"
                      />
                      <div className="absolute left-0 mt-1.5 z-30 w-60 rounded-xl border border-slate-200 bg-white p-2.5 shadow-xl dark:border-slate-700 dark:bg-[#1E2028] space-y-2">
                        <div className="text-[12px] font-semibold text-slate-700 dark:text-slate-200">
                          Gắn nhãn cho ghi chú
                        </div>
                        <div className="max-h-40 overflow-y-auto space-y-1">
                          {labels.map((lbl) => {
                            const active = note.labelIds.includes(lbl.id);
                            return (
                              <button
                                key={lbl.id}
                                type="button"
                                onClick={() => onToggleLabel(note.id, lbl.id)}
                                className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-[12.5px] text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                              >
                                <span className="flex items-center gap-2 truncate">
                                  <Bookmark className="w-3.5 h-3.5 shrink-0" style={{ color: lbl.color }} />
                                  <span className="truncate">{lbl.name}</span>
                                </span>
                                {active && <Check className="w-3.5 h-3.5 text-[#7C5CE6] shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const trimmed = newTagName.trim();
                            if (!trimmed) return;
                            const randomColor =
                              LABEL_COLOR_PALETTE[labels.length % LABEL_COLOR_PALETTE.length].hex;
                            onCreateAndAttachLabel(note.id, trimmed, randomColor);
                            setNewTagName('');
                          }}
                          className="pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1.5"
                        >
                          <input
                            type="text"
                            value={newTagName}
                            onChange={(e) => setNewTagName(e.target.value)}
                            placeholder="Tạo nhãn mới..."
                            maxLength={24}
                            className="flex-1 min-w-0 px-2 py-1 rounded-md border border-slate-200 text-[12px] bg-slate-50 text-slate-900 focus:outline-none focus:border-[#7C5CE6] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                          <button
                            type="submit"
                            className="px-2.5 py-1 rounded-md bg-[#7C5CE6] text-white text-[11.5px] font-semibold hover:bg-[#6A48D8] shrink-0"
                          >
                            Thêm
                          </button>
                        </form>
                      </div>
                    </>
                  )}
                </div>
              )}

              {attachedLabels.map((lbl) => (
                <span
                  key={lbl.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200/90 bg-slate-50/80 text-[12px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200"
                >
                  <Bookmark className="w-3 h-3 shrink-0" style={{ color: lbl.color }} />
                  <span>{lbl.name}</span>
                  {!note.isTrashed && (
                    <button
                      type="button"
                      onClick={() => onToggleLabel(note.id, lbl.id)}
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-white ml-0.5"
                      aria-label={`Gỡ nhãn ${lbl.name}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>

            {/* Rich Text ContentEditable Surface */}
            <div
              ref={editorRef}
              contentEditable={!note.isTrashed && !viewMode}
              spellCheck={false}
              suppressContentEditableWarning
              onInput={() => commitEditorHtml(false)}
              onCompositionEnd={() => commitEditorHtml(false)}
              onClick={handleEditorClick}
              onPaste={handleEditorPaste}
              onKeyDown={handleEditorKeyDown}
              onKeyUp={updateActiveFormats}
              onMouseUp={updateActiveFormats}
              data-placeholder="Bắt đầu viết ghi chú của bạn..."
              className="note-editor-content min-h-[380px] text-slate-800 dark:text-slate-100"
            />
          </div>
        </div>
        </div>
      </div>

      {/* Cover Image Modal */}
      {coverModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-[#1B1D24] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-slate-900 dark:text-white">
                Chọn ảnh bìa ghi chú
              </h3>
              <button
                type="button"
                onClick={() => setCoverModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <div className="text-[12px] font-semibold text-slate-500 dark:text-slate-400 mb-2">
                Ảnh bìa có sẵn
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {COVER_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      handleInsertImage(preset.url);
                      setCoverModalOpen(false);
                    }}
                    className="group relative h-24 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CE6]"
                  >
                    <img
                      src={preset.url}
                      alt={preset.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                    <div className="absolute inset-x-0 bottom-0 px-2 py-1 bg-gradient-to-t from-black/75 to-transparent text-[11px] font-medium text-white truncate">
                      {preset.name}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <input
                ref={coverFileInputRef}
                type="file"
                accept="image/*"
                onChange={handleCoverUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => coverFileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-dashed border-slate-300 hover:border-[#7C5CE6] text-[13px] font-medium text-slate-700 hover:text-[#5B3FD4] dark:border-slate-600 dark:text-slate-200 transition-colors"
              >
                <Upload className="w-4 h-4" />
                <span>Tải ảnh từ máy tính</span>
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = coverUrlInput.trim();
                  if (!trimmed) return;
                  handleInsertImage(trimmed);
                  setCoverUrlInput('');
                  setCoverModalOpen(false);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="url"
                  value={coverUrlInput}
                  onChange={(e) => setCoverUrlInput(e.target.value)}
                  placeholder="Hoặc dán URL ảnh bìa..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-[13px] bg-slate-50 text-slate-900 focus:outline-none focus:border-[#7C5CE6] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-[#7C5CE6] hover:bg-[#6A48D8] text-white text-[13px] font-semibold shrink-0"
                >
                  Lưu
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Trash Restore / Permanent Delete Confirmation Modal */}
      {trashConfirmAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
          onClick={() => setTrashConfirmAction(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-[#1B1D24] space-y-4"
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  trashConfirmAction === 'delete'
                    ? 'bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
                    : 'bg-[#EAE4FA] text-[#6A48D8] dark:bg-[#2B2444] dark:text-[#C8B9FA]'
                }`}
              >
                {trashConfirmAction === 'delete' ? (
                  <Trash2 className="w-5 h-5" />
                ) : (
                  <RotateCcw className="w-5 h-5" />
                )}
              </div>
              <div className="space-y-1">
                <h3 className="text-[15.5px] font-bold text-slate-900 dark:text-white leading-snug">
                  {trashConfirmAction === 'delete'
                    ? 'Bạn chắc chắn muốn xóa vĩnh viễn không?'
                    : 'Bạn chắc chắn muốn khôi phục không?'}
                </h3>
                <p className="text-[13px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {trashConfirmAction === 'delete'
                    ? 'Ghi chú này sẽ bị xóa hoàn toàn và không thể hoàn tác.'
                    : 'Ghi chú này sẽ được chuyển ra khỏi thùng rác về danh sách của bạn.'}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setTrashConfirmAction(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-[13px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = trashConfirmAction;
                  setTrashConfirmAction(null);
                  if (action === 'delete') {
                    onPermanentDelete(note.id);
                  } else {
                    onRestoreNote(note.id);
                  }
                }}
                className={`px-3.5 py-2 rounded-xl text-white text-[13px] font-semibold ${
                  trashConfirmAction === 'delete'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-[#7C5CE6] hover:bg-[#6A48D8]'
                }`}
              >
                {trashConfirmAction === 'delete' ? 'Xóa vĩnh viễn' : 'Khôi phục'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
