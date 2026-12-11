import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  FileText,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { getCustomNoteSurface, Label, Note, NOTE_COLOR_THEMES, SortOption } from '../types/note';
import { formatShortDate } from '../utils/storage';
import { NotePreviewBody } from './NotePreviewBody';

interface NoteListProps {
  title: string;
  notes: Note[];
  labels: Label[];
  selectedNoteId: string | null;
  onSelectNote: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  showFavoritePriority?: boolean;
  prioritizeFavorites?: boolean;
  onTogglePrioritizeFavorites?: () => void;
  onCollapseList: () => void;
  onCreateNote: () => void;
  isTrashView: boolean;
  onEmptyTrash: () => void;
}

const SORT_LABELS: Record<SortOption, string> = {
  updated_desc: 'Gần đây nhất',
  updated_asc: 'Cũ nhất',
  title_asc: 'Tiêu đề (A–Z)',
  created_desc: 'Tạo gần đây',
};

export const NoteList: React.FC<NoteListProps> = ({
  title,
  notes,
  labels,
  selectedNoteId,
  onSelectNote,
  onToggleFavorite,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  showFavoritePriority = false,
  prioritizeFavorites = false,
  onTogglePrioritizeFavorites,
  onCollapseList,
  onCreateNote,
  isTrashView,
  onEmptyTrash,
}) => {
  const [sortOpen, setSortOpen] = useState(false);
  const [confirmEmptyTrash, setConfirmEmptyTrash] = useState(false);
  const [emptyCountdown, setEmptyCountdown] = useState(0);
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!isTrashView || notes.length === 0) {
      setConfirmEmptyTrash(false);
      setEmptyCountdown(0);
    }
  }, [isTrashView, notes.length]);

  useEffect(() => {
    if (!confirmEmptyTrash) {
      setEmptyCountdown(0);
      return;
    }
    const intervalId = window.setInterval(() => {
      setEmptyCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(intervalId);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [confirmEmptyTrash]);

  const labelMap = React.useMemo(() => {
    const map: Record<string, Label> = {};
    for (const l of labels) map[l.id] = l;
    return map;
  }, [labels]);

  return (
    <section
      aria-label="Danh sách ghi chú"
      className="flex flex-col w-full md:w-[330px] lg:w-[375px] xl:w-[395px] shrink-0 h-full border-r border-slate-200/90 bg-white dark:border-slate-800 dark:bg-[#171920]"
    >
      {/* Header */}
      <div className="px-4 pt-4 pb-3 space-y-3 border-b border-slate-100 dark:border-slate-800/80">
        <div className="flex items-center justify-between gap-2">
          <h2
            onCopy={(e) => e.preventDefault()}
            className="text-[20px] font-bold tracking-tight text-slate-900 dark:text-white truncate select-none cursor-default"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onCollapseList}
            className="hidden md:inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 transition-colors shrink-0"
            title="Thu gọn danh sách ghi chú"
            aria-label="Thu gọn danh sách ghi chú"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm ghi chú..."
            className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-[#F4F3F1] text-[14px] text-slate-900 placeholder:text-slate-400 border border-transparent focus:border-[#7C5CE6]/60 focus:bg-white focus:outline-none transition-colors dark:bg-[#21242D] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-[#1B1D24]"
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

        {/* Count + Sort Row */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12.5px] text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
            {notes.length} ghi chú
          </span>

          <div className="flex items-center gap-1.5">
            {isTrashView && notes.length > 0 && (
              <>
                {confirmEmptyTrash ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={emptyCountdown > 0}
                      onClick={() => {
                        if (emptyCountdown > 0) return;
                        onEmptyTrash();
                        setConfirmEmptyTrash(false);
                      }}
                      className={`relative overflow-hidden inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11.5px] font-semibold whitespace-nowrap shrink-0 transition-all duration-200 ${
                        emptyCountdown > 0
                          ? 'bg-rose-100 text-rose-600 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70 cursor-not-allowed'
                          : 'bg-rose-600 text-white border border-rose-600 hover:bg-rose-700 shadow-xs cursor-pointer'
                      }`}
                    >
                      {emptyCountdown > 0 && (
                        <>
                          <span
                            aria-hidden="true"
                            className="absolute inset-y-0 left-0 bg-rose-500/20 dark:bg-rose-400/25 pointer-events-none animate-[trash-countdown-fill_3s_linear_forwards]"
                          />
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 16 16"
                            className="relative z-10 w-3.5 h-3.5 -rotate-90 shrink-0"
                          >
                            <circle
                              cx="8"
                              cy="8"
                              r="6"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              className="opacity-25"
                            />
                            <circle
                              cx="8"
                              cy="8"
                              r="6"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeDasharray="37.7"
                              className="animate-[trash-ring-progress_3s_linear_forwards]"
                            />
                          </svg>
                        </>
                      )}
                      <span className="relative z-10 tabular-nums">
                        {emptyCountdown > 0 ? `Xóa hết (${emptyCountdown}s)` : 'Xóa hết'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmEmptyTrash(false)}
                      className="px-1.5 py-1 rounded-md text-[11.5px] text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Hủy
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setEmptyCountdown(3);
                      setConfirmEmptyTrash(true);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[12px] font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Dọn sạch</span>
                  </button>
                )}
              </>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setSortOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[12.5px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                {showFavoritePriority && prioritizeFavorites && (
                  <Star className="w-3 h-3 text-amber-500 shrink-0" fill="currentColor" />
                )}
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
                  <div className="absolute right-0 mt-1.5 z-20 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-[#1E2028]">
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

                    {showFavoritePriority && onTogglePrioritizeFavorites && (
                      <>
                        <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                        <button
                          type="button"
                          role="switch"
                          aria-checked={prioritizeFavorites}
                          onClick={onTogglePrioritizeFavorites}
                          className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[12.5px] text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <span className="whitespace-nowrap font-medium">
                            Ưu tiên ưa thích
                          </span>
                          <span
                            aria-hidden="true"
                            className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors duration-150 ${
                              prioritizeFavorites
                                ? 'bg-[#7C5CE6]'
                                : 'bg-slate-300 dark:bg-slate-600'
                            }`}
                          >
                            <span
                              className={`inline-block h-3 w-3 rounded-full bg-white shadow-xs transition-transform duration-150 ${
                                prioritizeFavorites ? 'translate-x-3.5' : 'translate-x-0.5'
                              }`}
                            />
                          </span>
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Note Cards List */}
      <div className="flex-1 overflow-y-auto thin-scrollbar p-3.5 space-y-3">
        {notes.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-14 px-4">
            <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-3">
              {isTrashView && !searchQuery ? (
                <Trash2 className="w-5 h-5" />
              ) : (
                <FileText className="w-5 h-5" />
              )}
            </div>
            <p className="text-[14px] font-semibold text-slate-800 dark:text-slate-200 mb-1">
              {searchQuery
                ? 'Không tìm thấy ghi chú phù hợp'
                : isTrashView
                  ? 'Thùng rác đang trống'
                  : 'Chưa có ghi chú nào'}
            </p>
            <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mb-4 max-w-[220px]">
              {searchQuery
                ? 'Thử tìm với từ khóa khác hoặc xóa bộ lọc tìm kiếm.'
                : isTrashView
                  ? 'Các ghi chú bạn xóa sẽ xuất hiện tại đây trước khi xóa vĩnh viễn.'
                  : 'Hãy bắt đầu ghi lại ý tưởng, công việc hoặc nhật ký hôm nay.'}
            </p>
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[12.5px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Xóa tìm kiếm
              </button>
            ) : (
              !isTrashView && (
                <button
                  type="button"
                  onClick={onCreateNote}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#7C5CE6] hover:bg-[#6A48D8] text-white text-[12.5px] font-semibold transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tạo ghi chú mới</span>
                </button>
              )
            )}
          </div>
        ) : (
          notes.map((note) => {
            const isSelected = note.id === selectedNoteId;
            const theme = NOTE_COLOR_THEMES[note.color] || NOTE_COLOR_THEMES.default;
            const customSurface = getCustomNoteSurface(note.customColor);
            const hasCover = Boolean(note.coverImage && !brokenThumbs[note.id]);
            const noteLabels = note.labelIds
              .map((id) => labelMap[id]?.name)
              .filter(Boolean)
              .slice(0, 2);

            return (
              <div
                key={note.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectNote(note.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectNote(note.id);
                  }
                }}
                style={customSurface.style}
                className={`group relative flex flex-col text-left rounded-xl border overflow-hidden min-h-[148px] transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CE6] ${
                  customSurface.style ? customSurface.toneClass : theme.cardClass
                } ${
                  isSelected
                    ? 'ring-2 ring-[#7C5CE6]/70 border-[#7C5CE6]/50 dark:ring-[#9E84F7]/70'
                    : 'hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {/* Optional Full-Width Cover Image (adapts up to max height, showing part of tall images) */}
                {hasCover && (
                  <div className="w-full max-h-[220px] overflow-hidden bg-slate-950/[0.04] dark:bg-white/[0.05] shrink-0">
                    <img
                      src={note.coverImage}
                      alt={note.title || 'Ảnh bìa ghi chú'}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenThumbs((prev) => ({ ...prev, [note.id]: true }))
                      }
                      className="w-full h-auto max-h-[220px] object-cover block"
                    />
                  </div>
                )}

                <div className="flex-1 flex flex-col justify-between p-4 w-full">
                  <div className="min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <h3
                        className={`text-[16px] font-semibold leading-snug truncate ${
                          customSurface.style ? '' : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {note.title.trim() || 'Chưa đặt tiêu đề'}
                      </h3>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(note.id);
                        }}
                        className={`p-0.5 rounded transition-opacity shrink-0 ${
                          note.isFavorite
                            ? 'text-amber-500 opacity-100'
                            : 'text-slate-400 opacity-0 group-hover:opacity-100 hover:text-amber-500'
                        }`}
                        title={note.isFavorite ? 'Bỏ ưa thích' : 'Đánh dấu ưa thích'}
                        aria-label={note.isFavorite ? 'Bỏ ưa thích' : 'Đánh dấu ưa thích'}
                      >
                        <Star
                          className="w-4 h-4"
                          fill={note.isFavorite ? 'currentColor' : 'none'}
                        />
                      </button>
                    </div>

                    <NotePreviewBody
                      html={note.contentHtml}
                      emptyText="Ghi chú trống — nhấp để viết nội dung..."
                      italicEmpty
                      fadeOverflow
                      className={`text-[13.5px] font-normal leading-relaxed overflow-hidden max-h-[84px] ${
                        customSurface.style
                          ? 'note-meta-muted'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    />
                  </div>

                  {/* Zero-pill inline metadata */}
                  <div
                    className={`mt-auto pt-3 flex items-center gap-1.5 text-[12px] leading-[18px] truncate ${
                      customSurface.style
                        ? 'note-meta-muted'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <span className="tabular-nums shrink-0">
                      {formatShortDate(note.updatedAt)}
                    </span>
                    {noteLabels.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{noteLabels.join(' · ')}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
