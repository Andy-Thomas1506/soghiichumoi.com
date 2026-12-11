import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';

const BLOCK_CHILD_TAGS = new Set([
  'P',
  'DIV',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'UL',
  'OL',
  'BLOCKQUOTE',
  'PRE',
]);

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'IMG', 'SVG', 'VIDEO', 'AUDIO', 'INPUT']);

function hasMeaningfulContent(nodes: React.ReactNode[]): boolean {
  for (const n of nodes) {
    if (typeof n === 'string') {
      if (n.trim().length > 0) return true;
    } else if (n !== null && n !== undefined && typeof n !== 'boolean') {
      return true;
    }
  }
  return false;
}

export function parseSafeNotePreview(html: string): React.ReactNode[] {
  if (!html || typeof window === 'undefined') return [];
  const doc = new DOMParser().parseFromString(html, 'text/html');
  let keyCounter = 0;
  const nextKey = () => `np-${keyCounter++}`;

  const convertNode = (node: Node, insideListItem = false): React.ReactNode => {
    if (node.nodeType === Node.TEXT_NODE) {
      const cleaned = (node.textContent || '').replace(/[\u200B-\u200D\uFEFF]/g, '');
      return cleaned.length > 0 ? cleaned : null;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null;

    const el = node as HTMLElement;
    const tag = el.tagName;

    if (SKIP_TAGS.has(tag)) return null;
    if (tag === 'BR') return insideListItem ? null : <br key={nextKey()} />;

    // Todo checkbox item
    if (el.classList.contains('note-todo-item')) {
      const checkboxEl = el.querySelector('input[type="checkbox"]') as HTMLInputElement | null;
      const isChecked =
        el.getAttribute('data-checked') === 'true' ||
        Boolean(checkboxEl?.checked || checkboxEl?.hasAttribute('checked'));

      const todoTextSource = el.querySelector('.note-todo-text') || el;
      const todoChildren = Array.from(todoTextSource.childNodes)
        .map((child) => convertNode(child, true))
        .filter((item): item is React.ReactNode => item !== null);

      return (
        <div key={nextKey()} className="flex items-start gap-2 my-0.5">
          <span
            aria-hidden="true"
            className={`mt-[3px] w-3.5 h-3.5 rounded-[4px] border shrink-0 inline-flex items-center justify-center ${
              isChecked
                ? 'bg-[#7C5CE6] border-[#7C5CE6] text-white'
                : 'border-current opacity-55 bg-transparent'
            }`}
          >
            {isChecked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
          </span>
          <span className={`min-w-0 flex-1 ${isChecked ? 'opacity-65' : ''}`}>
            {hasMeaningfulContent(todoChildren) ? todoChildren : '\u00A0'}
          </span>
        </div>
      );
    }

    const children = Array.from(el.childNodes)
      .map((child) => convertNode(child, insideListItem || tag === 'LI'))
      .filter((item): item is React.ReactNode => item !== null);

    // Bold
    if (tag === 'B' || tag === 'STRONG') {
      if (!hasMeaningfulContent(children)) return null;
      return (
        <strong key={nextKey()} className="font-bold">
          {children}
        </strong>
      );
    }

    // Italic
    if (tag === 'I' || tag === 'EM') {
      if (!hasMeaningfulContent(children)) return null;
      return (
        <em key={nextKey()} className="italic">
          {children}
        </em>
      );
    }

    // Lists
    if (tag === 'UL') {
      const listItems = Array.from(el.children)
        .filter((child) => child.tagName === 'LI')
        .map((li) => convertNode(li, true))
        .filter((item): item is React.ReactNode => item !== null);
      if (listItems.length === 0) return null;
      return (
        <ul key={nextKey()} className="list-disc pl-4 space-y-0.5 my-1 first:mt-0 last:mb-0">
          {listItems}
        </ul>
      );
    }

    if (tag === 'OL') {
      const listItems = Array.from(el.children)
        .filter((child) => child.tagName === 'LI')
        .map((li) => convertNode(li, true))
        .filter((item): item is React.ReactNode => item !== null);
      if (listItems.length === 0) return null;
      return (
        <ol key={nextKey()} className="list-decimal pl-4 space-y-0.5 my-1 first:mt-0 last:mb-0">
          {listItems}
        </ol>
      );
    }

    if (tag === 'LI') {
      if (!hasMeaningfulContent(children)) return null;
      return <li key={nextKey()}>{children}</li>;
    }

    // Generic DIV may wrap other blocks (e.g. lists or todo items)
    if (tag === 'DIV') {
      const hasBlockChild = Array.from(el.children).some(
        (c) => BLOCK_CHILD_TAGS.has(c.tagName) || c.classList.contains('note-todo-item')
      );
      if (hasBlockChild) {
        return <React.Fragment key={nextKey()}>{children}</React.Fragment>;
      }
    }

    // Headings, paragraphs, blockquotes, generic divs -> plain normal text blocks
    if (BLOCK_CHILD_TAGS.has(tag)) {
      if (!hasMeaningfulContent(children)) return null;
      if (insideListItem) {
        return (
          <span key={nextKey()} className="block">
            {children}
          </span>
        );
      }
      return (
        <p key={nextKey()} className="my-0.5 first:mt-0 last:mb-0">
          {children}
        </p>
      );
    }

    // Inline elements (span, u, s, del, a, etc.) -> plain normal text unless inline bold/italic
    if (!hasMeaningfulContent(children)) return null;
    const fw = el.style.fontWeight;
    const isInlineBold =
      fw === 'bold' || fw === 'bolder' || (Number(fw) >= 600 && !Number.isNaN(Number(fw)));
    const isInlineItalic = el.style.fontStyle === 'italic';

    let wrapped: React.ReactNode = <React.Fragment key={nextKey()}>{children}</React.Fragment>;
    if (isInlineItalic) {
      wrapped = (
        <em key={nextKey()} className="italic">
          {wrapped}
        </em>
      );
    }
    if (isInlineBold) {
      wrapped = (
        <strong key={nextKey()} className="font-bold">
          {wrapped}
        </strong>
      );
    }
    return wrapped;
  };

  return Array.from(doc.body.childNodes)
    .map((child) => convertNode(child, false))
    .filter((item): item is React.ReactNode => item !== null);
}

interface NotePreviewBodyProps {
  html: string;
  className: string;
  emptyText?: string;
  italicEmpty?: boolean;
  fadeOverflow?: boolean;
}

export const NotePreviewBody: React.FC<NotePreviewBodyProps> = ({
  html,
  className,
  emptyText = 'Ghi chú trống...',
  italicEmpty = false,
  fadeOverflow = false,
}) => {
  const nodes = useMemo(() => parseSafeNotePreview(html), [html]);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);

  useLayoutEffect(() => {
    if (!fadeOverflow) {
      setIsOverflowing(false);
      return;
    }
    const el = containerRef.current;
    if (!el) return;

    const checkOverflow = () => {
      const next = el.scrollHeight > el.clientHeight + 1;
      setIsOverflowing((prev) => (prev === next ? prev : next));
    };

    checkOverflow();
    const observer = new ResizeObserver(checkOverflow);
    observer.observe(el);
    return () => observer.disconnect();
  }, [fadeOverflow, nodes, className]);

  return (
    <div
      ref={containerRef}
      className={`${className}${fadeOverflow && isOverflowing ? ' note-preview-fade' : ''}`}
    >
      {nodes.length > 0 ? (
        nodes
      ) : (
        <p className={italicEmpty ? 'italic opacity-80' : 'opacity-80'}>{emptyText}</p>
      )}
    </div>
  );
};
