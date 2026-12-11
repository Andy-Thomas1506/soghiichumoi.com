import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  CheckSquare,
  Image as ImageIcon,
  Italic,
  List,
  Minus,
  Palette,
  Plus,
  Redo2,
  RotateCcw,
  Strikethrough,
  Underline,
  Undo2,
  Upload,
} from 'lucide-react';
import { NOTE_COLOR_THEMES, NoteColor } from '../types/note';
import { compressImageFile } from '../utils/storage';

export interface ActiveFormats {
  block: 'p' | 'h1' | 'h2' | 'h3';
  isTodo: boolean;
  isList: boolean;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikeThrough: boolean;
  align: 'left' | 'center' | 'right';
}

interface EditorToolbarProps {
  activeFormats: ActiveFormats;
  onFormatBlock: (tag: 'H1' | 'H2' | 'H3' | 'P') => void;
  onExecCommand: (cmd: string, value?: string) => void;
  onToggleBulletList: () => void;
  onInsertChecklist: () => void;
  onInsertImage: (src: string, alt?: string) => void;
  hasImage?: boolean;
  onRemoveImage?: () => void;
  zoom: number;
  onZoomChange: (next: number) => void;
  noteColor: NoteColor;
  customColor?: string;
  onColorChange: (color: NoteColor) => void;
  onCustomColorChange: (hex?: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  disabled?: boolean;
  titleFocused?: boolean;
  viewMode?: boolean;
}

interface PopoverPos {
  top: number;
  right: number;
}

export const EditorToolbar: React.FC<EditorToolbarProps> = ({
  activeFormats,
  onFormatBlock,
  onExecCommand,
  onToggleBulletList,
  onInsertChecklist,
  onInsertImage,
  hasImage = false,
  onRemoveImage,
  zoom,
  onZoomChange,
  noteColor,
  customColor,
  onColorChange,
  onCustomColorChange,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  disabled = false,
  titleFocused = false,
  viewMode = false,
}) => {
  const formattingDisabled = disabled || viewMode || titleFocused;
  const imageDisabled = disabled || viewMode;
  const disabledReason = viewMode
    ? 'Không khả dụng ở chế độ xem'
    : 'Không khả dụng khi đang chỉnh sửa tiêu đề';
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);
  const [popoverPos, setPopoverPos] = useState<PopoverPos>({ top: 56, right: 16 });
  const [imageUrl, setImageUrl] = useState('');
  const [imageError, setImageError] = useState('');
  const [zoomInput, setZoomInput] = useState(String(zoom));

  const fileInputRef = useRef<HTMLInputElement>(null);
  const paletteBtnRef = useRef<HTMLButtonElement>(null);
  const imageBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setZoomInput(String(zoom));
  }, [zoom]);

  const commitZoomInput = () => {
    const trimmed = zoomInput.trim();
    if (!trimmed || trimmed === '-') {
      setZoomInput(String(zoom));
      return;
    }
    const parsed = Math.round(Number(trimmed));
    if (Number.isNaN(parsed)) {
      setZoomInput(String(zoom));
      return;
    }
    const clamped = Math.min(300, Math.max(60, parsed));
    setZoomInput(String(clamped));
    onZoomChange(clamped);
  };

  const computeAnchorPos = (btn: HTMLButtonElement | null): PopoverPos => {
    if (!btn) return { top: 56, right: 16 };
    const rect = btn.getBoundingClientRect();
    const right = Math.max(12, window.innerWidth - rect.right);
    return {
      top: rect.bottom + 8,
      right,
    };
  };

  useEffect(() => {
    if (disabled) {
      setPaletteOpen(false);
      setImageOpen(false);
    } else if (viewMode) {
      setImageOpen(false);
    }
  }, [disabled, viewMode]);

  useEffect(() => {
    if (!paletteOpen && !imageOpen) return;
    const handleResize = () => {
      if (paletteOpen) setPopoverPos(computeAnchorPos(paletteBtnRef.current));
      if (imageOpen) setPopoverPos(computeAnchorPos(imageBtnRef.current));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [paletteOpen, imageOpen]);

  const preventBlur = (e: React.MouseEvent) => {
    e.preventDefault();
  };

  const btnBase = (active = false) =>
    `inline-flex items-center justify-center h-8 min-w-8 px-2 rounded-lg text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CE6] cursor-pointer disabled:opacity-40 disabled:cursor-default whitespace-nowrap shrink-0 ${
      active
        ? 'bg-[#EAE4FA] text-[#5B3FD4] dark:bg-[#2B2444] dark:text-[#C8B9FA]'
        : 'text-slate-700 enabled:hover:bg-slate-100 dark:text-slate-300 dark:enabled:hover:bg-slate-800'
    }`;

  const divider = (
    <div className="h-4 w-px bg-slate-200 dark:bg-slate-700/80 mx-1 shrink-0" aria-hidden="true" />
  );

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageError('');
    try {
      const dataUrl = await compressImageFile(file, 1100);
      onInsertImage(dataUrl, file.name);
      setImageOpen(false);
    } catch {
      setImageError('Không thể đọc tệp ảnh này.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleInsertUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = imageUrl.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('/')) {
      setImageError('Vui lòng nhập đường dẫn bắt đầu bằng http:// hoặc https://');
      return;
    }
    onInsertImage(trimmed, 'Hình ảnh minh họa');
    setImageUrl('');
    setImageError('');
    setImageOpen(false);
  };

  const activeSwatchColor =
    customColor || NOTE_COLOR_THEMES[noteColor]?.previewHex || '#FFFFFF';

  return (
    <>
      <div className="min-h-12 py-1.5 px-3 md:px-5 border-b border-slate-200/90 bg-white dark:border-slate-800 dark:bg-[#171920] flex items-center overflow-x-auto thin-scrollbar shrink-0">
        <div className="flex items-center gap-0.5 mx-auto w-max">
          {/* Headings */}
          <button
            type="button"
            disabled={formattingDisabled || activeFormats.isTodo || activeFormats.isList}
            onMouseDown={preventBlur}
            onClick={() => onFormatBlock(activeFormats.block === 'h1' ? 'P' : 'H1')}
            className={btnBase(
              !formattingDisabled &&
                !activeFormats.isTodo &&
                !activeFormats.isList &&
                activeFormats.block === 'h1'
            )}
            title={
              viewMode || titleFocused
                ? disabledReason
                : activeFormats.isTodo
                  ? 'Tắt ô công việc để sử dụng tiêu đề (H1)'
                  : activeFormats.isList
                    ? 'Tắt danh sách gạch đầu dòng để sử dụng tiêu đề (H1)'
                    : 'Tiêu đề lớn (H1)'
            }
          >
            H1
          </button>
          <button
            type="button"
            disabled={formattingDisabled || activeFormats.isTodo || activeFormats.isList}
            onMouseDown={preventBlur}
            onClick={() => onFormatBlock(activeFormats.block === 'h2' ? 'P' : 'H2')}
            className={btnBase(
              !formattingDisabled &&
                !activeFormats.isTodo &&
                !activeFormats.isList &&
                activeFormats.block === 'h2'
            )}
            title={
              viewMode || titleFocused
                ? disabledReason
                : activeFormats.isTodo
                  ? 'Tắt ô công việc để sử dụng tiêu đề (H2)'
                  : activeFormats.isList
                    ? 'Tắt danh sách gạch đầu dòng để sử dụng tiêu đề (H2)'
                    : 'Tiêu đề vừa (H2)'
            }
          >
            H2
          </button>
          <button
            type="button"
            disabled={formattingDisabled || activeFormats.isTodo || activeFormats.isList}
            onMouseDown={preventBlur}
            onClick={() => onFormatBlock(activeFormats.block === 'h3' ? 'P' : 'H3')}
            className={btnBase(
              !formattingDisabled &&
                !activeFormats.isTodo &&
                !activeFormats.isList &&
                activeFormats.block === 'h3'
            )}
            title={
              viewMode || titleFocused
                ? disabledReason
                : activeFormats.isTodo
                  ? 'Tắt ô công việc để sử dụng tiêu đề (H3)'
                  : activeFormats.isList
                    ? 'Tắt danh sách gạch đầu dòng để sử dụng tiêu đề (H3)'
                    : 'Tiêu đề nhỏ (H3)'
            }
          >
            H3
          </button>

          {divider}

          {/* Zoom Controls */}
          <button
            type="button"
            disabled={disabled || zoom >= 300}
            onMouseDown={preventBlur}
            onClick={() => onZoomChange(Math.min(300, zoom + 10))}
            className={btnBase(false)}
            title="Phóng to trang giấy (tối đa 300%)"
            aria-label="Phóng to"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <div
            className={`inline-flex items-center h-7 px-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/60 focus-within:border-[#7C5CE6] focus-within:ring-1 focus-within:ring-[#7C5CE6] ${
              disabled ? 'opacity-40 cursor-default' : ''
            }`}
            title="Nhập mức thu phóng (60% – 300%)"
          >
            <input
              type="text"
              inputMode="numeric"
              disabled={disabled}
              value={zoomInput}
              onChange={(e) => {
                const cleaned = e.target.value.replace(/(?!^-)-|[^\d-]/g, '').slice(0, 5);
                setZoomInput(cleaned);
              }}
              onFocus={(e) => e.currentTarget.select()}
              onBlur={commitZoomInput}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitZoomInput();
                  e.currentTarget.blur();
                } else if (e.key === 'Escape') {
                  setZoomInput(String(zoom));
                  e.currentTarget.blur();
                }
              }}
              aria-label="Mức thu phóng (%)"
              className="w-8 bg-transparent text-right text-[12px] font-medium tabular-nums text-slate-700 dark:text-slate-200 focus:outline-none disabled:cursor-default"
            />
            <span className="text-[11.5px] font-medium text-slate-400 dark:text-slate-500 pl-0.5 select-none">
              %
            </span>
          </div>
          <button
            type="button"
            disabled={disabled || zoom <= 60}
            onMouseDown={preventBlur}
            onClick={() => onZoomChange(Math.max(60, zoom - 10))}
            className={btnBase(false)}
            title="Thu nhỏ trang giấy (tối thiểu 60%)"
            aria-label="Thu nhỏ"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>

          {divider}

          {/* Inline Formatting */}
          <button
            type="button"
            disabled={formattingDisabled}
            onMouseDown={preventBlur}
            onClick={() => onExecCommand('bold')}
            className={btnBase(!formattingDisabled && activeFormats.bold)}
            title={
              viewMode || titleFocused
                ? disabledReason
                : 'In đậm (Ctrl+B)'
            }
            aria-label="In đậm"
          >
            <Bold className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={formattingDisabled}
            onMouseDown={preventBlur}
            onClick={() => onExecCommand('italic')}
            className={btnBase(!formattingDisabled && activeFormats.italic)}
            title={
              viewMode || titleFocused
                ? disabledReason
                : 'In nghiêng (Ctrl+I)'
            }
            aria-label="In nghiêng"
          >
            <Italic className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={formattingDisabled}
            onMouseDown={preventBlur}
            onClick={() => onExecCommand('underline')}
            className={btnBase(!formattingDisabled && activeFormats.underline)}
            title={
              viewMode || titleFocused
                ? disabledReason
                : 'Gạch chân (Ctrl+U)'
            }
            aria-label="Gạch chân"
          >
            <Underline className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={formattingDisabled}
            onMouseDown={preventBlur}
            onClick={() => onExecCommand('strikeThrough')}
            className={btnBase(!formattingDisabled && activeFormats.strikeThrough)}
            title={
              viewMode || titleFocused
                ? disabledReason
                : 'Gạch ngang'
            }
            aria-label="Gạch ngang"
          >
            <Strikethrough className="w-4 h-4" />
          </button>

          {divider}

          {/* Text Alignment */}
          <button
            type="button"
            disabled={formattingDisabled}
            onMouseDown={preventBlur}
            onClick={() => onExecCommand('justifyLeft')}
            className={btnBase(!formattingDisabled && activeFormats.align === 'left')}
            title={
              viewMode || titleFocused
                ? disabledReason
                : 'Căn trái'
            }
            aria-label="Căn trái"
          >
            <AlignLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={formattingDisabled || activeFormats.isTodo}
            onMouseDown={preventBlur}
            onClick={() => onExecCommand('justifyCenter')}
            className={btnBase(
              !formattingDisabled && !activeFormats.isTodo && activeFormats.align === 'center'
            )}
            title={
              viewMode || titleFocused
                ? disabledReason
                : activeFormats.isTodo
                  ? 'Tắt ô công việc để sử dụng căn giữa'
                  : 'Căn giữa'
            }
            aria-label="Căn giữa"
          >
            <AlignCenter className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={formattingDisabled || activeFormats.isTodo}
            onMouseDown={preventBlur}
            onClick={() => onExecCommand('justifyRight')}
            className={btnBase(
              !formattingDisabled && !activeFormats.isTodo && activeFormats.align === 'right'
            )}
            title={
              viewMode || titleFocused
                ? disabledReason
                : activeFormats.isTodo
                  ? 'Tắt ô công việc để sử dụng căn phải'
                  : 'Căn phải'
            }
            aria-label="Căn phải"
          >
            <AlignRight className="w-4 h-4" />
          </button>

          {divider}

          {/* Insert Image */}
          <button
            ref={imageBtnRef}
            type="button"
            disabled={imageDisabled}
            onClick={() => {
              if (imageDisabled) return;
              const next = !imageOpen;
              setImageOpen(next);
              setPaletteOpen(false);
              if (next) setPopoverPos(computeAnchorPos(imageBtnRef.current));
            }}
            className={btnBase(!imageDisabled && (imageOpen || hasImage))}
            title={
              viewMode
                ? 'Không khả dụng ở chế độ xem'
                : hasImage
                  ? 'Thay thế ảnh ghi chú (tối đa 1 ảnh)'
                  : 'Chèn ảnh cho ghi chú (tối đa 1 ảnh)'
            }
            aria-label={hasImage ? 'Thay thế ảnh ghi chú' : 'Chèn ảnh cho ghi chú'}
          >
            <ImageIcon className="w-4 h-4" />
          </button>

          {/* Bullet List */}
          <button
            type="button"
            disabled={formattingDisabled}
            onMouseDown={preventBlur}
            onClick={onToggleBulletList}
            className={btnBase(!formattingDisabled && activeFormats.isList)}
            title={
              viewMode || titleFocused
                ? disabledReason
                : activeFormats.isList
                  ? 'Tắt danh sách gạch đầu dòng'
                  : 'Chuyển thành danh sách gạch đầu dòng'
            }
            aria-label={
              activeFormats.isList
                ? 'Tắt danh sách gạch đầu dòng'
                : 'Danh sách gạch đầu dòng'
            }
          >
            <List className="w-4 h-4" />
          </button>

          {/* Checklist */}
          <button
            type="button"
            disabled={formattingDisabled}
            onMouseDown={preventBlur}
            onClick={onInsertChecklist}
            className={btnBase(!formattingDisabled && activeFormats.isTodo)}
            title={
              viewMode || titleFocused
                ? disabledReason
                : activeFormats.isTodo
                  ? 'Tắt ô đánh dấu công việc'
                  : 'Chuyển thành ô đánh dấu công việc'
            }
            aria-label={
              activeFormats.isTodo
                ? 'Tắt ô đánh dấu công việc'
                : 'Thêm ô đánh dấu công việc'
            }
          >
            <CheckSquare className="w-4 h-4" />
          </button>

          {/* Paper Color Palette */}
          <button
            ref={paletteBtnRef}
            type="button"
            disabled={disabled}
            onClick={() => {
              const next = !paletteOpen;
              setPaletteOpen(next);
              setImageOpen(false);
              if (next) setPopoverPos(computeAnchorPos(paletteBtnRef.current));
            }}
            className={`${btnBase(paletteOpen)} gap-1.5`}
            title="Đổi màu nền ghi chú"
            aria-label="Đổi màu nền ghi chú"
          >
            <Palette className="w-4 h-4" />
            <span
              className="w-3 h-3 rounded-full border border-slate-300 dark:border-slate-500 shrink-0"
              style={{ backgroundColor: activeSwatchColor }}
              aria-hidden="true"
            />
          </button>

          {divider}

          {/* Undo / Redo */}
          <button
            type="button"
            disabled={disabled || !canUndo}
            onMouseDown={preventBlur}
            onClick={onUndo}
            className={btnBase(false)}
            title="Hoàn tác (Ctrl+Z)"
            aria-label="Hoàn tác"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={disabled || !canRedo}
            onMouseDown={preventBlur}
            onClick={onRedo}
            className={btnBase(false)}
            title="Làm lại (Ctrl+Y)"
            aria-label="Làm lại"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Fixed-positioned Image Popover (never clipped by toolbar scroll) */}
      {imageOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setImageOpen(false)}
            aria-hidden="true"
          />
          <div
            style={{ top: popoverPos.top, right: popoverPos.right }}
            className="fixed z-50 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-[#1E2028] space-y-2.5"
          >
            <div className="space-y-0.5">
              <div className="text-[12.5px] font-semibold text-slate-900 dark:text-white">
                {hasImage ? 'Thay thế ảnh ghi chú' : 'Chèn ảnh cho ghi chú (tối đa 1 ảnh)'}
              </div>
              <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                {hasImage
                  ? 'Ghi chú đã có 1 ảnh đầu trang. Chọn ảnh mới sẽ thay thế ảnh hiện tại.'
                  : 'Ảnh sẽ hiển thị ở đầu trang ghi chú. Tối đa 1 ảnh mỗi ghi chú.'}
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-dashed border-slate-300 hover:border-[#7C5CE6] text-[12.5px] font-medium text-slate-700 hover:text-[#5B3FD4] dark:border-slate-600 dark:text-slate-200 dark:hover:border-[#9E84F7] transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{hasImage ? 'Chọn ảnh mới để thay thế' : 'Tải ảnh từ thiết bị'}</span>
            </button>
            <form onSubmit={handleInsertUrl} className="space-y-1.5">
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Hoặc dán URL hình ảnh..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-[12.5px] bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#7C5CE6] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              {imageError && (
                <p className="text-[11.5px] text-rose-600 dark:text-rose-400">{imageError}</p>
              )}
              <button
                type="submit"
                className="w-full py-1.5 rounded-lg bg-[#7C5CE6] hover:bg-[#6A48D8] text-white text-[12px] font-semibold transition-colors"
              >
                {hasImage ? 'Thay thế từ URL' : 'Chèn từ URL'}
              </button>
            </form>
            {hasImage && onRemoveImage && (
              <button
                type="button"
                onClick={() => {
                  onRemoveImage();
                  setImageOpen(false);
                }}
                className="w-full py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/30 text-[12px] font-medium transition-colors"
              >
                Gỡ ảnh hiện tại
              </button>
            )}
          </div>
        </>
      )}

      {/* Fixed-positioned Note Background Color Popover */}
      {paletteOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setPaletteOpen(false)}
            aria-hidden="true"
          />
          <div
            style={{ top: popoverPos.top, right: popoverPos.right }}
            className="fixed z-50 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-[#1E2028] space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-semibold text-slate-800 dark:text-slate-100">
                Màu nền ghi chú
              </span>
              {(noteColor !== 'default' || customColor) && (
                <button
                  type="button"
                  onClick={() => {
                    onColorChange('default');
                    onCustomColorChange(undefined);
                  }}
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
                const selected = !customColor && noteColor === cKey;
                return (
                  <button
                    key={cKey}
                    type="button"
                    onClick={() => {
                      onCustomColorChange(undefined);
                      onColorChange(cKey);
                      setPaletteOpen(false);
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
              <label className="flex items-center gap-2 text-[12px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="color"
                  value={customColor || NOTE_COLOR_THEMES[noteColor]?.previewHex || '#FFFFFF'}
                  onChange={(e) => onCustomColorChange(e.target.value)}
                  className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent p-0"
                />
                <span>Chọn màu tùy ý</span>
              </label>
              {customColor && (
                <span className="text-[11px] font-mono-tabular uppercase text-slate-500 dark:text-slate-400">
                  {customColor}
                </span>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
};
