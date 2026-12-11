import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ChevronDown,
  Copy,
  Download,
  MoreVertical,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { getCustomNoteSurface, Label, Note, NOTE_COLOR_THEMES, SortOption } from '../types/note';
import { formatShortDate, isNoteEmpty, noteToMarkdown } from '../utils/storage';
import { NotePreviewBody } from './NotePreviewBody';

interface ArchiveViewProps {
  notes: Note[];
  labels: Label[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  onOpenNote: (id: string) => void;
  onUnarchiveNote: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onDuplicateNote: (id: string) => void;
  onTrashNote: (id: string) => void;
}

const SORT_LABELS: Record<SortOption, string> = {
  updated_desc: 'Gần đây nhất',
  updated_asc: 'Cũ nhất',
  title_asc: 'Tiêu đề (A–Z)',
  created_desc: 'Tạo gần đây',
};

export const ArchiveView: React.FC<ArchiveViewProps> = ({
  notes,
  labels,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  onOpenNote,
  onUnarchiveNote,
  onToggleFavorite,
  onDuplicateNote,
  onTrashNote,
}) => {
  const [sortOpen, setSortOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({});

  const labelMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const l of labels) map[l.id] = l.name;
    return map;
  }, [labels]);

  const totalArchived = useMemo(
    () => notes.filter((n) => !n.isTrashed && n.isArchived).length,
    [notes]
  );

  const favoriteArchived = useMemo(
    () => notes.filter((n) => !n.isTrashed && n.isArchived && n.isFavorite).length,
    [notes]
  );

  const handleExportMarkdown = (note: Note) => {
    if (isNoteEmpty(note)) return;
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
    setOpenMenuId(null);
  };

  return (
    <main className="flex-1 h-full overflow-y-auto thin-scrollbar bg-[#F9F9FB] dark:bg-[#111216]">
      <div className="max-w-5xl mx-auto px-5 sm:px-8 md:px-12 py-8 md:py-10 space-y-8">
        {/* Archive Header (Home-style) */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200/80 dark:border-slate-800">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-[12.5px] font-medium text-slate-500 dark:text-slate-400">
              <Archive className="w-3.5 h-3.5" />
              <span>Kho lưu trữ cá nhân</span>
            </div>
            <h1 className="text-[28px] sm:text-[34px] font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              Lưu trữ
            </h1>
            <p className="text-[13.5px] text-slate-500 dark:text-slate-400 tabular-nums">
              {totalArchived} ghi chú đã lưu trữ · {favoriteArchived} ưa thích
            </p>
          </div>

          {/* Search + Sort Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-initial sm:w-60">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Tìm trong lưu trữ..."
                className="w-full pl-9 pr-8 py-2 rounded-xl bg-white text-[13.5px] text-slate-900 placeholder:text-slate-400 border border-slate-200/90 focus:border-[#7C5CE6]/60 focus:outline-none transition-colors dark:bg-[#171920] dark:border-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  aria-label="Xóa tìm kiếm"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setSortOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200/90 bg-white hover:bg-slate-50 text-[13px] font-medium text-slate-700 dark:border-slate-800 dark:bg-[#171920] dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <span>{SORT_LABELS[sortBy]}</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-60" />
              </button>

              {sortOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setSortOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-1.5 z-20 w-44 rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-[#1E2028]">
                    {(Object.keys(SORT_LABELS) as SortOption[]).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          onSortChange(opt);
                          setSortOpen(false);
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[12.5px] transition-colors ${
                          sortBy === opt
                            ? 'bg-[#EAE4FA] text-[#5B3FD4] font-semibold dark:bg-[#2B2444] dark:text-[#C8B9FA]'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                        }`}
                      >
                        {SORT_LABELS[opt]}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Archived Cards Grid */}
        {notes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-3">
            <div className="w-11 h-11 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
              <Archive className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-[15px] font-semibold text-slate-800 dark:text-slate-200">
                {searchQuery ? 'Không tìm thấy ghi chú phù hợp' : 'Chưa có ghi chú nào được lưu trữ'}
              </p>
              <p className="text-[13.5px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {searchQuery
                  ? 'Thử tìm với từ khóa khác hoặc xóa bộ lọc tìm kiếm.'
                  : 'Khi bạn chọn Lưu trữ trên một ghi chú, ghi chú đó sẽ được chuyển gọn gàng vào đây.'}
              </p>
            </div>
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Xóa tìm kiếm
              </button>
            )}
          </div>
        ) : (
          <section className="space-y-3.5">
            {searchQuery && (
              <div className="text-[13px] text-slate-500 dark:text-slate-400 tabular-nums">
                Tìm thấy {notes.length} ghi chú phù hợp
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {notes.map((note) => {
                const theme = NOTE_COLOR_THEMES[note.color] || NOTE_COLOR_THEMES.default;
                const customSurface = getCustomNoteSurface(note.customColor);
                const hasCover = Boolean(note.coverImage && !brokenThumbs[note.id]);
                const lblNames = note.labelIds
                  .map((id) => labelMap[id])
                  .filter(Boolean)
                  .slice(0, 2);
                const menuOpen = openMenuId === note.id;
                const isEmpty = isNoteEmpty(note);

                return (
                  <div
                    key={note.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenNote(note.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenNote(note.id);
                      }
                    }}
                    style={customSurface.style}
                    className={`group relative flex flex-col text-left rounded-xl border overflow-visible transition-all duration-150 cursor-pointer hover:border-[#7C5CE6]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CE6] ${
                      customSurface.style ? customSurface.toneClass : theme.cardClass
                    }`}
                  >
                    {hasCover && (
                      <div className="h-28 w-full overflow-hidden rounded-t-[11px] bg-slate-100 dark:bg-slate-800 shrink-0">
                        <img
                          src={note.coverImage}
                          alt={note.title || 'Ảnh bìa'}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenThumbs((prev) => ({ ...prev, [note.id]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    <div className="flex-1 flex flex-col justify-between p-4 w-full">
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <h3
                            className={`leading-snug min-w-0 ${
                              customSurface.style ? '' : 'text-slate-900 dark:text-white'
                            } ${
                              hasCover
                                ? 'text-[15px] font-semibold truncate'
                                : 'text-[16.5px] font-bold line-clamp-2'
                            }`}
                          >
                            {note.title.trim() || 'Chưa đặt tiêu đề'}
                          </h3>

                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleFavorite(note.id);
                              }}
                              className={`p-1 rounded-md transition-opacity ${
                                note.isFavorite
                                  ? 'text-amber-500 opacity-100'
                                  : 'text-slate-400 opacity-0 group-hover:opacity-100 hover:text-amber-500'
                              }`}
                              title={note.isFavorite ? 'Bỏ ưa thích' : 'Đánh dấu ưa thích'}
                              aria-label={note.isFavorite ? 'Bỏ ưa thích' : 'Đánh dấu ưa thích'}
                            >
                              <Star
                                className="w-3.5 h-3.5"
                                fill={note.isFavorite ? 'currentColor' : 'none'}
                              />
                            </button>

                            <div className="relative">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenMenuId(menuOpen ? null : note.id);
                                }}
                                className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-900/5 dark:hover:text-white dark:hover:bg-white/10 transition-colors"
                                title="Tùy chọn ghi chú"
                                aria-label="Tùy chọn ghi chú"
                              >
                                <MoreVertical className="w-3.5 h-3.5" />
                              </button>

                              {menuOpen && (
                                <>
                                  <div
                                    className="fixed inset-0 z-20"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenMenuId(null);
                                    }}
                                    aria-hidden="true"
                                  />
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="absolute right-0 mt-1 z-30 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-[#1E2028] space-y-0.5 text-[12.5px] text-slate-700 dark:text-slate-200"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onUnarchiveNote(note.id);
                                        setOpenMenuId(null);
                                      }}
                                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                                    >
                                      <ArchiveRestore className="w-3.5 h-3.5 text-[#7C5CE6]" />
                                      <span>Bỏ lưu trữ</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isEmpty}
                                      onClick={() => {
                                        if (isEmpty) return;
                                        onDuplicateNote(note.id);
                                        setOpenMenuId(null);
                                      }}
                                      title={isEmpty ? 'Nhập nội dung trước khi nhân bản' : undefined}
                                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg enabled:hover:bg-slate-100 dark:enabled:hover:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500 disabled:cursor-default disabled:select-none"
                                    >
                                      <Copy className="w-3.5 h-3.5 shrink-0 opacity-80" />
                                      <span>Nhân bản ghi chú</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isEmpty}
                                      onClick={() => handleExportMarkdown(note)}
                                      title={isEmpty ? 'Nhập nội dung trước khi xuất Markdown' : undefined}
                                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg enabled:hover:bg-slate-100 dark:enabled:hover:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500 disabled:cursor-default disabled:select-none"
                                    >
                                      <Download className="w-3.5 h-3.5 shrink-0 opacity-80" />
                                      <span>Xuất Markdown (.md)</span>
                                    </button>
                                    <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                                    {note.isFavorite ? (
                                      <div
                                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-400 dark:text-slate-500 cursor-default select-none"
                                        title="Bỏ ưa thích trước khi xóa ghi chú"
                                      >
                                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                        <div className="min-w-0 leading-tight">
                                          <div>Chuyển vào thùng rác</div>
                                          <div className="text-[10.5px] opacity-80">
                                            Bỏ ưa thích để xóa
                                          </div>
                                        </div>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={isEmpty}
                                        onClick={() => {
                                          if (isEmpty) return;
                                          onTrashNote(note.id);
                                          setOpenMenuId(null);
                                        }}
                                        title={isEmpty ? 'Nhập nội dung trước khi chuyển vào thùng rác' : undefined}
                                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg enabled:text-rose-600 enabled:hover:bg-rose-50 dark:enabled:text-rose-400 dark:enabled:hover:bg-rose-950/40 disabled:text-slate-400 dark:disabled:text-slate-500 disabled:cursor-default disabled:select-none"
                                      >
                                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                        <span>Chuyển vào thùng rác</span>
                                      </button>
                                    )}
                                  </div>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <NotePreviewBody
                          html={note.contentHtml}
                          emptyText="Ghi chú trống — nhấp để viết nội dung..."
                          italicEmpty
                          fadeOverflow
                          className={`font-normal leading-relaxed mb-3 overflow-hidden ${
                            customSurface.style
                              ? 'note-meta-muted'
                              : 'text-slate-600 dark:text-slate-400'
                          } ${
                            hasCover
                              ? 'text-[13px] max-h-[96px]'
                              : 'text-[13.5px] max-h-[156px]'
                          }`}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-900/10 dark:border-white/10">
                        <div
                          className={`flex items-center gap-1.5 text-[11.5px] truncate min-w-0 ${
                            customSurface.style
                              ? 'note-meta-muted'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          <span className="tabular-nums shrink-0">
                            {formatShortDate(note.updatedAt)}
                          </span>
                          {lblNames.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{lblNames.join(' · ')}</span>
                            </>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onUnarchiveNote(note.id);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11.5px] font-medium text-slate-600 hover:text-[#5B3FD4] hover:bg-slate-900/5 dark:text-slate-300 dark:hover:text-[#C8B9FA] dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                          title="Bỏ lưu trữ ghi chú này"
                        >
                          <ArchiveRestore className="w-3.5 h-3.5" />
                          <span>Bỏ lưu trữ</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </main>
  );
};
