import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  ArrowUpRight,
  Check,
  Circle,
  Copy,
  Diamond,
  Download,
  Eraser,
  Grid3X3,
  Highlighter,
  Minus,
  MousePointer2,
  Pencil,
  Plus,
  Redo2,
  Square,
  StickyNote,
  Trash2,
  Triangle,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  Project,
  WhiteboardBackground,
  WhiteboardBoard,
  WhiteboardElement,
  WhiteboardPoint,
  WhiteboardTool,
} from '../types/project';

interface BrainstormViewProps {
  boards: WhiteboardBoard[];
  projects: Project[];
  theme: 'light' | 'dark';
  activeBoardId: string | null;
  onSelectBoardId: (id: string | null) => void;
  onCreateBoard: (title: string, projectId?: string | null) => WhiteboardBoard;
  onUpdateBoard: (updated: WhiteboardBoard) => void;
  onDuplicateBoard: (boardId: string) => void;
  onDeleteBoard: (boardId: string) => void;
}

const CANVAS_WIDTH = 1600;
const CANVAS_HEIGHT = 1000;

const STROKE_COLORS = [
  '#0f172a',
  '#475569',
  '#2563eb',
  '#4f46e5',
  '#059669',
  '#d97706',
  '#e11d48',
  '#7c3aed',
];

const FILL_COLORS = [
  'transparent',
  '#fef3c7',
  '#dbeafe',
  '#dcfce7',
  '#fce7f3',
  '#ede9fe',
  '#f1f5f9',
  '#ffffff',
];

const STICKY_COLORS = ['#fef08a', '#bbf7d0', '#bfdbfe', '#fbcfe8', '#ddd6fe', '#fed7aa'];

const STROKE_WIDTHS = [2, 4, 7];
const FONT_SIZES = [14, 18, 24, 32];

const TOOLS: Array<{ id: WhiteboardTool; label: string; icon: typeof Pencil; shortcut: string }> = [
  { id: 'select', label: 'Select', icon: MousePointer2, shortcut: 'V' },
  { id: 'pen', label: 'Pen', icon: Pencil, shortcut: 'P' },
  { id: 'highlighter', label: 'Highlight', icon: Highlighter, shortcut: 'H' },
  { id: 'eraser', label: 'Eraser', icon: Eraser, shortcut: 'E' },
  { id: 'text', label: 'Text', icon: Type, shortcut: 'T' },
  { id: 'sticky', label: 'Sticky', icon: StickyNote, shortcut: 'N' },
  { id: 'rect', label: 'Rect', icon: Square, shortcut: 'R' },
  { id: 'ellipse', label: 'Oval', icon: Circle, shortcut: 'O' },
  { id: 'diamond', label: 'Diamond', icon: Diamond, shortcut: 'D' },
  { id: 'triangle', label: 'Triangle', icon: Triangle, shortcut: '' },
  { id: 'line', label: 'Line', icon: Minus, shortcut: 'L' },
  { id: 'arrow', label: 'Arrow', icon: ArrowUpRight, shortcut: 'A' },
];

type DragState =
  | { kind: 'draw_path'; element: Extract<WhiteboardElement, { type: 'pen' | 'highlighter' }> }
  | {
      kind: 'draw_shape';
      startX: number;
      startY: number;
      element: Extract<WhiteboardElement, { type: 'rect' | 'ellipse' | 'diamond' | 'triangle' }>;
    }
  | {
      kind: 'draw_line';
      element: Extract<WhiteboardElement, { type: 'line' | 'arrow' }>;
    }
  | {
      kind: 'move';
      id: string;
      startX: number;
      startY: number;
      orig: WhiteboardElement;
      moved: boolean;
    }
  | {
      kind: 'resize_box';
      id: string;
      startX: number;
      startY: number;
      orig: Extract<
        WhiteboardElement,
        { type: 'rect' | 'ellipse' | 'diamond' | 'triangle' | 'text' | 'sticky' }
      >;
    }
  | {
      kind: 'resize_line';
      id: string;
      endpoint: 'start' | 'end';
      orig: Extract<WhiteboardElement, { type: 'line' | 'arrow' }>;
    }
  | { kind: 'erase'; erasedAny: boolean };

function pointsToPath(points: WhiteboardPoint[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    return `M ${points[0].x} ${points[0].y} L ${points[0].x + 0.5} ${points[0].y + 0.5}`;
  }
  return points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
}

type BoxWhiteboardElement = Extract<
  WhiteboardElement,
  { type: 'rect' | 'ellipse' | 'diamond' | 'triangle' | 'text' | 'sticky' }
>;

function isBoxElement(el: WhiteboardElement): el is BoxWhiteboardElement {
  return 'x' in el && 'y' in el && 'width' in el && 'height' in el;
}

function getElementBounds(el: WhiteboardElement): { x: number; y: number; w: number; h: number } {
  if (el.type === 'pen' || el.type === 'highlighter') {
    if (el.points.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
    let minX = el.points[0].x;
    let maxX = el.points[0].x;
    let minY = el.points[0].y;
    let maxY = el.points[0].y;
    for (const pt of el.points) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
    return { x: minX - 6, y: minY - 6, w: maxX - minX + 12, h: maxY - minY + 12 };
  }
  if (el.type === 'line' || el.type === 'arrow') {
    const minX = Math.min(el.x1, el.x2);
    const minY = Math.min(el.y1, el.y2);
    return {
      x: minX,
      y: minY,
      w: Math.abs(el.x2 - el.x1),
      h: Math.abs(el.y2 - el.y1),
    };
  }
  if (isBoxElement(el)) {
    return { x: el.x, y: el.y, w: el.width, h: el.height };
  }
  return { x: 0, y: 0, w: 0, h: 0 };
}

function getShapePoints(
  type: 'diamond' | 'triangle',
  x: number,
  y: number,
  w: number,
  h: number,
): string {
  if (type === 'diamond') {
    return `${x + w / 2},${y} ${x + w},${y + h / 2} ${x + w / 2},${y + h} ${x},${y + h / 2}`;
  }
  return `${x + w / 2},${y} ${x + w},${y + h} ${x},${y + h}`;
}

export function BrainstormView({
  boards,
  projects,
  theme,
  activeBoardId,
  onSelectBoardId,
  onCreateBoard,
  onUpdateBoard,
  onDuplicateBoard,
  onDeleteBoard,
}: BrainstormViewProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [tool, setTool] = useState<WhiteboardTool>('select');
  const [strokeColor, setStrokeColor] = useState<string>(theme === 'dark' ? '#e2e8f0' : '#0f172a');
  const [fillColor, setFillColor] = useState<string>('transparent');
  const [stickyColor, setStickyColor] = useState<string>('#fef08a');
  const [strokeWidth, setStrokeWidth] = useState<number>(3);
  const [fontSize, setFontSize] = useState<number>(18);
  const [zoom, setZoom] = useState<number>(1);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [dragState, setDragState] = useState<DragState | null>(null);

  const [undoStack, setUndoStack] = useState<WhiteboardElement[][]>([]);
  const [redoStack, setRedoStack] = useState<WhiteboardElement[][]>([]);

  const [isRenamingBoard, setIsRenamingBoard] = useState(false);
  const [boardTitleDraft, setBoardTitleDraft] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDeleteBoard, setConfirmDeleteBoard] = useState(false);

  const activeBoard = useMemo(
    () => boards.find((b) => b.id === activeBoardId) ?? boards[0] ?? null,
    [boards, activeBoardId],
  );

  // Sync default stroke contrast when theme changes
  useEffect(() => {
    setStrokeColor((prev) => {
      if (theme === 'dark' && prev === '#0f172a') return '#e2e8f0';
      if (theme === 'light' && prev === '#e2e8f0') return '#0f172a';
      return prev;
    });
  }, [theme]);

  // Reset history when switching boards
  useEffect(() => {
    setUndoStack([]);
    setRedoStack([]);
    setSelectedId(null);
    setEditingId(null);
    setConfirmClear(false);
    setConfirmDeleteBoard(false);
    setIsRenamingBoard(false);
  }, [activeBoard?.id]);

  const commitElements = (nextElements: WhiteboardElement[], recordUndo = true) => {
    if (!activeBoard) return;
    if (recordUndo) {
      setUndoStack((prev) => [...prev.slice(-29), activeBoard.elements]);
      setRedoStack([]);
    }
    onUpdateBoard({
      ...activeBoard,
      elements: nextElements,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleUndo = () => {
    if (!activeBoard || undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, activeBoard.elements]);
    setSelectedId(null);
    setEditingId(null);
    onUpdateBoard({
      ...activeBoard,
      elements: previous,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleRedo = () => {
    if (!activeBoard || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, activeBoard.elements]);
    setSelectedId(null);
    setEditingId(null);
    onUpdateBoard({
      ...activeBoard,
      elements: next,
      updatedAt: new Date().toISOString(),
    });
  };

  const commitEditingText = () => {
    if (!activeBoard || !editingId) return;
    const nextElements = activeBoard.elements.map((el) => {
      if (el.id !== editingId) return el;
      if (el.type === 'text' || el.type === 'sticky') {
        return { ...el, text: editingText };
      }
      if (el.type === 'rect' || el.type === 'ellipse' || el.type === 'diamond' || el.type === 'triangle') {
        return { ...el, label: editingText };
      }
      return el;
    });
    const cleanElements = nextElements.filter((el) => {
      if (el.type === 'text' && el.id === editingId && el.text.trim() === '') {
        return false;
      }
      return true;
    });
    commitElements(cleanElements);
    setEditingId(null);
    setEditingText('');
  };

  const deleteSelected = () => {
    if (!activeBoard || !selectedId) return;
    commitElements(activeBoard.elements.filter((el) => el.id !== selectedId));
    setSelectedId(null);
    setEditingId(null);
  };

  // Keyboard shortcuts (Delete, Undo, Redo, tool keys)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (editingId || inField) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        deleteSelected();
        return;
      }

      if (e.key === 'Escape') {
        setSelectedId(null);
        setTool('select');
        return;
      }

      if (!e.metaKey && !e.ctrlKey && !e.altKey) {
        const key = e.key.toLowerCase();
        const shortcutMap: Record<string, WhiteboardTool> = {
          v: 'select',
          p: 'pen',
          h: 'highlighter',
          e: 'eraser',
          t: 'text',
          n: 'sticky',
          r: 'rect',
          o: 'ellipse',
          d: 'diamond',
          l: 'line',
          a: 'arrow',
        };
        if (shortcutMap[key]) {
          setTool(shortcutMap[key]);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const toCanvasPoint = (e: ReactPointerEvent<SVGSVGElement | Element>): WhiteboardPoint => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(CANVAS_WIDTH, ((e.clientX - rect.left) / rect.width) * CANVAS_WIDTH)),
      y: Math.max(0, Math.min(CANVAS_HEIGHT, ((e.clientY - rect.top) / rect.height) * CANVAS_HEIGHT)),
    };
  };

  const handleCanvasPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!activeBoard || e.button !== 0) return;
    if (editingId) {
      commitEditingText();
    }

    const pt = toCanvasPoint(e);

    if (tool === 'select') {
      setSelectedId(null);
      return;
    }

    if (tool === 'eraser') {
      setDragState({ kind: 'erase', erasedAny: false });
      return;
    }

    if (tool === 'text') {
      const id = `wb-txt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const newText: WhiteboardElement = {
        id,
        type: 'text',
        x: Math.min(pt.x, CANVAS_WIDTH - 240),
        y: Math.min(pt.y, CANVAS_HEIGHT - 80),
        width: 240,
        height: 56,
        text: '',
        color: strokeColor,
        fontSize,
      };
      commitElements([...activeBoard.elements, newText]);
      setSelectedId(id);
      setEditingId(id);
      setEditingText('');
      setTool('select');
      return;
    }

    if (tool === 'sticky') {
      const id = `wb-stk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const newSticky: WhiteboardElement = {
        id,
        type: 'sticky',
        x: Math.min(pt.x, CANVAS_WIDTH - 200),
        y: Math.min(pt.y, CANVAS_HEIGHT - 160),
        width: 196,
        height: 150,
        text: '',
        fillColor: stickyColor,
        color: '#0f172a',
      };
      commitElements([...activeBoard.elements, newSticky]);
      setSelectedId(id);
      setEditingId(id);
      setEditingText('');
      setTool('select');
      return;
    }

    if (tool === 'pen' || tool === 'highlighter') {
      const id = `wb-path-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      setDragState({
        kind: 'draw_path',
        element: {
          id,
          type: tool,
          points: [pt],
          color: strokeColor,
          strokeWidth: tool === 'highlighter' ? 18 : strokeWidth,
        },
      });
      e.currentTarget.setPointerCapture?.(e.pointerId);
      return;
    }

    if (tool === 'line' || tool === 'arrow') {
      const id = `wb-line-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      setDragState({
        kind: 'draw_line',
        element: {
          id,
          type: tool,
          x1: pt.x,
          y1: pt.y,
          x2: pt.x,
          y2: pt.y,
          color: strokeColor,
          strokeWidth,
        },
      });
      e.currentTarget.setPointerCapture?.(e.pointerId);
      return;
    }

    if (tool === 'rect' || tool === 'ellipse' || tool === 'diamond' || tool === 'triangle') {
      const id = `wb-shp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      setDragState({
        kind: 'draw_shape',
        startX: pt.x,
        startY: pt.y,
        element: {
          id,
          type: tool,
          x: pt.x,
          y: pt.y,
          width: 4,
          height: 4,
          color: strokeColor,
          fillColor,
          strokeWidth,
          label: '',
        },
      });
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
  };

  const handleElementPointerDown = (e: ReactPointerEvent<Element>, el: WhiteboardElement) => {
    if (!activeBoard) return;
    if (tool === 'eraser') {
      e.stopPropagation();
      commitElements(activeBoard.elements.filter((item) => item.id !== el.id));
      setDragState({ kind: 'erase', erasedAny: true });
      return;
    }
    if (tool !== 'select') return;
    e.stopPropagation();
    const pt = toCanvasPoint(e);
    setSelectedId(el.id);
    setDragState({
      kind: 'move',
      id: el.id,
      startX: pt.x,
      startY: pt.y,
      orig: el,
      moved: false,
    });
    svgRef.current?.setPointerCapture?.(e.pointerId);
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!dragState || !activeBoard) return;
    const pt = toCanvasPoint(e);

    if (dragState.kind === 'draw_path') {
      const last = dragState.element.points[dragState.element.points.length - 1];
      if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 2) return;
      setDragState({
        ...dragState,
        element: {
          ...dragState.element,
          points: [...dragState.element.points, pt],
        },
      });
      return;
    }

    if (dragState.kind === 'draw_line') {
      setDragState({
        ...dragState,
        element: {
          ...dragState.element,
          x2: pt.x,
          y2: pt.y,
        },
      });
      return;
    }

    if (dragState.kind === 'draw_shape') {
      const x = Math.min(dragState.startX, pt.x);
      const y = Math.min(dragState.startY, pt.y);
      const width = Math.max(8, Math.abs(pt.x - dragState.startX));
      const height = Math.max(8, Math.abs(pt.y - dragState.startY));
      setDragState({
        ...dragState,
        element: { ...dragState.element, x, y, width, height },
      });
      return;
    }

    if (dragState.kind === 'move') {
      const dx = pt.x - dragState.startX;
      const dy = pt.y - dragState.startY;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && !dragState.moved) return;

      const updated = activeBoard.elements.map((el) => {
        if (el.id !== dragState.id) return el;
        const orig = dragState.orig;
        if (orig.type === 'pen' || orig.type === 'highlighter') {
          return {
            ...orig,
            points: orig.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
          };
        }
        if (orig.type === 'line' || orig.type === 'arrow') {
          return {
            ...orig,
            x1: orig.x1 + dx,
            y1: orig.y1 + dy,
            x2: orig.x2 + dx,
            y2: orig.y2 + dy,
          };
        }
        if (isBoxElement(orig)) {
          return {
            ...orig,
            x: Math.max(0, Math.min(CANVAS_WIDTH - orig.width, orig.x + dx)),
            y: Math.max(0, Math.min(CANVAS_HEIGHT - orig.height, orig.y + dy)),
          };
        }
        return orig;
      });

      onUpdateBoard({ ...activeBoard, elements: updated, updatedAt: new Date().toISOString() });
      if (!dragState.moved) {
        setUndoStack((prev) => [...prev.slice(-29), activeBoard.elements]);
        setRedoStack([]);
        setDragState({ ...dragState, moved: true });
      }
      return;
    }

    if (dragState.kind === 'resize_box') {
      const width = Math.max(60, dragState.orig.width + (pt.x - dragState.startX));
      const height = Math.max(36, dragState.orig.height + (pt.y - dragState.startY));
      const updated = activeBoard.elements.map((el) =>
        el.id === dragState.id ? ({ ...el, width, height } as WhiteboardElement) : el,
      );
      onUpdateBoard({ ...activeBoard, elements: updated, updatedAt: new Date().toISOString() });
      return;
    }

    if (dragState.kind === 'resize_line') {
      const updated = activeBoard.elements.map((el) => {
        if (el.id !== dragState.id || (el.type !== 'line' && el.type !== 'arrow')) return el;
        return dragState.endpoint === 'start'
          ? { ...el, x1: pt.x, y1: pt.y }
          : { ...el, x2: pt.x, y2: pt.y };
      });
      onUpdateBoard({ ...activeBoard, elements: updated, updatedAt: new Date().toISOString() });
    }
  };

  const handleCanvasPointerUp = () => {
    if (!dragState || !activeBoard) return;

    if (dragState.kind === 'draw_path') {
      if (dragState.element.points.length >= 1) {
        commitElements([...activeBoard.elements, dragState.element]);
      }
    } else if (dragState.kind === 'draw_line') {
      const len = Math.hypot(
        dragState.element.x2 - dragState.element.x1,
        dragState.element.y2 - dragState.element.y1,
      );
      if (len >= 8) {
        commitElements([...activeBoard.elements, dragState.element]);
        setSelectedId(dragState.element.id);
      }
    } else if (dragState.kind === 'draw_shape') {
      const el =
        dragState.element.width < 16 && dragState.element.height < 16
          ? { ...dragState.element, width: 140, height: 90 }
          : dragState.element;
      commitElements([...activeBoard.elements, el]);
      setSelectedId(el.id);
    }

    setDragState(null);
  };

  const handleElementDoubleClick = (el: WhiteboardElement) => {
    if (el.type === 'text' || el.type === 'sticky') {
      setSelectedId(el.id);
      setEditingId(el.id);
      setEditingText(el.text);
    } else if (
      el.type === 'rect' ||
      el.type === 'ellipse' ||
      el.type === 'diamond' ||
      el.type === 'triangle'
    ) {
      setSelectedId(el.id);
      setEditingId(el.id);
      setEditingText(el.label ?? '');
    }
  };

  const selectedElement = useMemo(
    () => activeBoard?.elements.find((el) => el.id === selectedId) ?? null,
    [activeBoard, selectedId],
  );

  const applyColorToSelection = (color: string) => {
    setStrokeColor(color);
    if (!activeBoard || !selectedElement) return;
    commitElements(
      activeBoard.elements.map((el) => (el.id === selectedElement.id ? { ...el, color } : el)),
    );
  };

  const applyFillToSelection = (fill: string) => {
    if (!activeBoard) return;
    if (selectedElement?.type === 'sticky') {
      setStickyColor(fill === 'transparent' ? '#fef08a' : fill);
      commitElements(
        activeBoard.elements.map((el) =>
          el.id === selectedElement.id ? { ...el, fillColor: fill } : el,
        ),
      );
      return;
    }
    setFillColor(fill);
    if (
      selectedElement &&
      (selectedElement.type === 'rect' ||
        selectedElement.type === 'ellipse' ||
        selectedElement.type === 'diamond' ||
        selectedElement.type === 'triangle')
    ) {
      commitElements(
        activeBoard.elements.map((el) =>
          el.id === selectedElement.id ? { ...el, fillColor: fill } : el,
        ),
      );
    }
  };

  const applyStrokeWidthToSelection = (width: number) => {
    setStrokeWidth(width);
    if (!activeBoard || !selectedElement) return;
    if (selectedElement.type === 'text' || selectedElement.type === 'sticky') return;
    commitElements(
      activeBoard.elements.map((el) =>
        el.id === selectedElement.id ? { ...el, strokeWidth: width } : el,
      ),
    );
  };

  const applyFontSizeToSelection = (size: number) => {
    setFontSize(size);
    if (!activeBoard || !selectedElement || selectedElement.type !== 'text') return;
    commitElements(
      activeBoard.elements.map((el) =>
        el.id === selectedElement.id ? { ...el, fontSize: size } : el,
      ),
    );
  };

  const handleExportPng = () => {
    const svg = svgRef.current;
    if (!svg || !activeBoard) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    // Remove selection outlines from export
    clone.querySelectorAll('[data-selection-ui="true"]').forEach((n) => n.remove());
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(CANVAS_WIDTH));
    clone.setAttribute('height', String(CANVAS_HEIGHT));

    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(clone);
    const svgBlob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = CANVAS_WIDTH;
      canvas.height = CANVAS_HEIGHT;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = theme === 'dark' ? '#0f172a' : '#ffffff';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      const link = document.createElement('a');
      link.download = `${(activeBoard.title || 'brainstorm').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
      link.href = canvas.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    };
    img.src = url;
  };

  const renderElement = (el: WhiteboardElement, isPreview = false) => {
    const isSelected = !isPreview && el.id === selectedId && tool === 'select';
    const isBeingEdited = el.id === editingId;

    if (el.type === 'pen' || el.type === 'highlighter') {
      const d = pointsToPath(el.points);
      return (
        <g
          key={el.id}
          onPointerDown={(e) => handleElementPointerDown(e, el)}
          style={{ cursor: tool === 'select' ? 'move' : tool === 'eraser' ? 'crosshair' : undefined }}
        >
          <path
            d={d}
            fill="none"
            stroke="transparent"
            strokeWidth={Math.max(14, el.strokeWidth + 8)}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={d}
            fill="none"
            stroke={el.color}
            strokeOpacity={el.type === 'highlighter' ? 0.35 : 1}
            strokeWidth={el.strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );
    }

    if (el.type === 'line' || el.type === 'arrow') {
      return (
        <g
          key={el.id}
          onPointerDown={(e) => handleElementPointerDown(e, el)}
          style={{ cursor: tool === 'select' ? 'move' : tool === 'eraser' ? 'crosshair' : undefined }}
        >
          <line
            x1={el.x1}
            y1={el.y1}
            x2={el.x2}
            y2={el.y2}
            stroke="transparent"
            strokeWidth={Math.max(14, el.strokeWidth + 8)}
          />
          <line
            x1={el.x1}
            y1={el.y1}
            x2={el.x2}
            y2={el.y2}
            stroke={el.color}
            strokeWidth={el.strokeWidth}
            strokeLinecap="round"
            markerEnd={el.type === 'arrow' ? `url(#wb-arrow-${el.id})` : undefined}
          />
          {el.type === 'arrow' && (
            <defs>
              <marker
                id={`wb-arrow-${el.id}`}
                markerWidth="10"
                markerHeight="10"
                refX="8"
                refY="5"
                orient="auto"
              >
                <path d="M 0 1 L 9 5 L 0 9 z" fill={el.color} />
              </marker>
            </defs>
          )}
          {isSelected && (
            <g data-selection-ui="true">
              <circle
                cx={el.x1}
                cy={el.y1}
                r={7}
                fill="#ffffff"
                stroke="#4f46e5"
                strokeWidth={2}
                style={{ cursor: 'grab' }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setUndoStack((prev) => [...prev.slice(-29), activeBoard!.elements]);
                  setRedoStack([]);
                  setDragState({ kind: 'resize_line', id: el.id, endpoint: 'start', orig: el });
                  svgRef.current?.setPointerCapture?.(e.pointerId);
                }}
              />
              <circle
                cx={el.x2}
                cy={el.y2}
                r={7}
                fill="#ffffff"
                stroke="#4f46e5"
                strokeWidth={2}
                style={{ cursor: 'grab' }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setUndoStack((prev) => [...prev.slice(-29), activeBoard!.elements]);
                  setRedoStack([]);
                  setDragState({ kind: 'resize_line', id: el.id, endpoint: 'end', orig: el });
                  svgRef.current?.setPointerCapture?.(e.pointerId);
                }}
              />
            </g>
          )}
        </g>
      );
    }

    if (el.type === 'rect' || el.type === 'ellipse' || el.type === 'diamond' || el.type === 'triangle') {
      return (
        <g
          key={el.id}
          onPointerDown={(e) => handleElementPointerDown(e, el)}
          onDoubleClick={(e) => {
            e.stopPropagation();
            handleElementDoubleClick(el);
          }}
          style={{ cursor: tool === 'select' ? 'move' : tool === 'eraser' ? 'crosshair' : undefined }}
        >
          {el.type === 'rect' && (
            <rect
              x={el.x}
              y={el.y}
              width={el.width}
              height={el.height}
              rx={10}
              fill={el.fillColor}
              stroke={el.color}
              strokeWidth={el.strokeWidth}
            />
          )}
          {el.type === 'ellipse' && (
            <ellipse
              cx={el.x + el.width / 2}
              cy={el.y + el.height / 2}
              rx={el.width / 2}
              ry={el.height / 2}
              fill={el.fillColor}
              stroke={el.color}
              strokeWidth={el.strokeWidth}
            />
          )}
          {(el.type === 'diamond' || el.type === 'triangle') && (
            <polygon
              points={getShapePoints(el.type, el.x, el.y, el.width, el.height)}
              fill={el.fillColor}
              stroke={el.color}
              strokeWidth={el.strokeWidth}
              strokeLinejoin="round"
            />
          )}
          {el.label && !isBeingEdited && (
            <foreignObject x={el.x + 8} y={el.y + 8} width={Math.max(0, el.width - 16)} height={Math.max(0, el.height - 16)}>
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  fontSize: '14px',
                  fontWeight: 500,
                  color: el.fillColor !== 'transparent' ? '#0f172a' : el.color,
                  overflow: 'hidden',
                  wordBreak: 'break-word',
                  pointerEvents: 'none',
                }}
              >
                {el.label}
              </div>
            </foreignObject>
          )}
        </g>
      );
    }

    if (el.type === 'text') {
      return (
        <g
          key={el.id}
          onPointerDown={(e) => handleElementPointerDown(e, el)}
          onDoubleClick={(e) => {
            e.stopPropagation();
            handleElementDoubleClick(el);
          }}
          style={{ cursor: tool === 'select' ? 'move' : tool === 'eraser' ? 'crosshair' : undefined }}
        >
          <rect
            x={el.x}
            y={el.y}
            width={el.width}
            height={el.height}
            fill="transparent"
            stroke={isSelected ? '#4f46e5' : 'transparent'}
            strokeDasharray="4 3"
          />
          {!isBeingEdited && (
            <foreignObject x={el.x + 4} y={el.y + 4} width={Math.max(0, el.width - 8)} height={Math.max(0, el.height - 8)}>
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  fontSize: `${el.fontSize}px`,
                  lineHeight: 1.3,
                  color: el.color,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  pointerEvents: 'none',
                }}
              >
                {el.text || 'Double-click to edit'}
              </div>
            </foreignObject>
          )}
        </g>
      );
    }

    if (el.type === 'sticky') {
      return (
        <g
          key={el.id}
          onPointerDown={(e) => handleElementPointerDown(e, el)}
          onDoubleClick={(e) => {
            e.stopPropagation();
            handleElementDoubleClick(el);
          }}
          style={{ cursor: tool === 'select' ? 'move' : tool === 'eraser' ? 'crosshair' : undefined }}
        >
          <rect
            x={el.x + 3}
            y={el.y + 5}
            width={el.width}
            height={el.height}
            rx={6}
            fill="rgba(15,23,42,0.12)"
          />
          <rect
            x={el.x}
            y={el.y}
            width={el.width}
            height={el.height}
            rx={6}
            fill={el.fillColor}
            stroke="rgba(15,23,42,0.12)"
            strokeWidth={1}
          />
          {!isBeingEdited && (
            <foreignObject x={el.x + 12} y={el.y + 12} width={Math.max(0, el.width - 24)} height={Math.max(0, el.height - 24)}>
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  fontSize: '14px',
                  lineHeight: 1.4,
                  color: '#0f172a',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  overflow: 'hidden',
                  pointerEvents: 'none',
                }}
              >
                {el.text || 'Double-click to write idea...'}
              </div>
            </foreignObject>
          )}
        </g>
      );
    }

    return null;
  };

  const renderSelectionBox = () => {
    if (!selectedElement || tool !== 'select') return null;
    if (selectedElement.type === 'line' || selectedElement.type === 'arrow') return null;
    const b = getElementBounds(selectedElement);
    const canResize =
      selectedElement.type === 'rect' ||
      selectedElement.type === 'ellipse' ||
      selectedElement.type === 'diamond' ||
      selectedElement.type === 'triangle' ||
      selectedElement.type === 'text' ||
      selectedElement.type === 'sticky';

    return (
      <g data-selection-ui="true">
        <rect
          x={b.x - 4}
          y={b.y - 4}
          width={b.w + 8}
          height={b.h + 8}
          fill="none"
          stroke="#4f46e5"
          strokeWidth={1.5}
          strokeDasharray="5 3"
          pointerEvents="none"
        />
        {canResize && (
          <rect
            x={b.x + b.w - 4}
            y={b.y + b.h - 4}
            width={12}
            height={12}
            rx={3}
            fill="#ffffff"
            stroke="#4f46e5"
            strokeWidth={2}
            style={{ cursor: 'nwse-resize' }}
            onPointerDown={(e) => {
              e.stopPropagation();
              const pt = toCanvasPoint(e);
              setUndoStack((prev) => [...prev.slice(-29), activeBoard!.elements]);
              setRedoStack([]);
              setDragState({
                kind: 'resize_box',
                id: selectedElement.id,
                startX: pt.x,
                startY: pt.y,
                orig: selectedElement,
              });
              svgRef.current?.setPointerCapture?.(e.pointerId);
            }}
          />
        )}
      </g>
    );
  };

  const editingElement = useMemo(
    () => activeBoard?.elements.find((el) => el.id === editingId) ?? null,
    [activeBoard, editingId],
  );

  const boardBgFill = theme === 'dark' ? '#0f172a' : '#ffffff';
  const dotColor = theme === 'dark' ? '#334155' : '#cbd5e1';
  const gridColor = theme === 'dark' ? '#1e293b' : '#e2e8f0';

  if (!activeBoard) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          No brainstorm boards yet
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Create a digital whiteboard to sketch ideas, drop sticky notes, shapes, text boxes, and connectors.
        </p>
        <button
          type="button"
          onClick={() => {
            const created = onCreateBoard('Main Brainstorm');
            onSelectBoardId(created.id);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create First Whiteboard</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Board Switcher & Actions Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-[340px] sm:max-w-md">
            {boards.map((board) => (
              <button
                key={board.id}
                type="button"
                onClick={() => onSelectBoardId(board.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  board.id === activeBoard.id
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {board.title}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              const created = onCreateBoard(`Board ${boards.length + 1}`);
              onSelectBoardId(created.id);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Board</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isRenamingBoard ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (boardTitleDraft.trim()) {
                  onUpdateBoard({
                    ...activeBoard,
                    title: boardTitleDraft.trim(),
                    updatedAt: new Date().toISOString(),
                  });
                }
                setIsRenamingBoard(false);
              }}
              className="flex items-center gap-1"
            >
              <input
                type="text"
                autoFocus
                value={boardTitleDraft}
                onChange={(e) => setBoardTitleDraft(e.target.value)}
                className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 w-36"
              />
              <button
                type="submit"
                className="p-1 rounded bg-emerald-600 text-white cursor-pointer"
                aria-label="Save board name"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setBoardTitleDraft(activeBoard.title);
                setIsRenamingBoard(true);
              }}
              className="px-2 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Rename
            </button>
          )}

          {projects.length > 0 && (
            <select
              aria-label="Link board to project"
              value={activeBoard.projectId || ''}
              onChange={(e) =>
                onUpdateBoard({
                  ...activeBoard,
                  projectId: e.target.value || null,
                  updatedAt: new Date().toISOString(),
                })
              }
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 text-xs text-slate-700 dark:text-slate-300 max-w-[160px]"
            >
              <option value="">Standalone board</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  Link: {p.title}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => onDuplicateBoard(activeBoard.id)}
            title="Duplicate board"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">PNG</span>
          </button>

          {boards.length > 1 &&
            (confirmDeleteBoard ? (
              <div className="inline-flex items-center gap-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    onDeleteBoard(activeBoard.id);
                    setConfirmDeleteBoard(false);
                  }}
                  className="px-2 py-1 rounded bg-rose-600 text-white cursor-pointer"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteBoard(false)}
                  className="px-1.5 py-1 rounded text-slate-500 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteBoard(true)}
                title="Delete board"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            ))}
        </div>
      </div>

      {/* Drawing & Shape Toolbar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Tools */}
          <div className="flex flex-wrap items-center gap-1">
            {TOOLS.map((item) => {
              const Icon = item.icon;
              const isActive = tool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTool(item.id)}
                  title={item.shortcut ? `${item.label} (${item.shortcut})` : item.label}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* History, Zoom & Clear */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              title="Undo (Ctrl/Cmd + Z)"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              title="Redo (Ctrl/Cmd + Shift + Z)"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>

            <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" />

            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="text-[11px] font-mono text-slate-500 dark:text-slate-400 min-w-[38px] text-center cursor-pointer"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>

            {selectedElement && (
              <>
                <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" />
                <button
                  type="button"
                  onClick={deleteSelected}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Delete</span>
                </button>
              </>
            )}

            <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" />

            {confirmClear ? (
              <div className="inline-flex items-center gap-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    commitElements([]);
                    setSelectedId(null);
                    setConfirmClear(false);
                  }}
                  className="px-2 py-1 rounded bg-rose-600 text-white cursor-pointer"
                >
                  Clear all
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-1.5 py-1 rounded text-slate-500 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={activeBoard.elements.length === 0}
                onClick={() => setConfirmClear(true)}
                className="px-2 py-1 rounded-lg text-xs text-slate-500 hover:text-rose-600 disabled:opacity-40 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Style Row: Stroke, Fill, Width/Font, Grid */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 font-medium">Ink</span>
            {STROKE_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => applyColorToSelection(c)}
                aria-label={`Stroke color ${c}`}
                className={`w-5 h-5 rounded-full border cursor-pointer transition-transform ${
                  strokeColor === c
                    ? 'scale-110 ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-slate-900'
                    : 'border-slate-300 dark:border-slate-600'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 font-medium">
              {tool === 'sticky' || selectedElement?.type === 'sticky' ? 'Note' : 'Fill'}
            </span>
            {(tool === 'sticky' || selectedElement?.type === 'sticky'
              ? STICKY_COLORS
              : FILL_COLORS
            ).map((c) => {
              const current =
                tool === 'sticky' || selectedElement?.type === 'sticky' ? stickyColor : fillColor;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => applyFillToSelection(c)}
                  aria-label={`Fill color ${c}`}
                  className={`w-5 h-5 rounded border cursor-pointer ${
                    current === c
                      ? 'ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-slate-900'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                  style={{
                    backgroundColor: c === 'transparent' ? undefined : c,
                    backgroundImage:
                      c === 'transparent'
                        ? 'linear-gradient(135deg, transparent 44%, #ef4444 44%, #ef4444 56%, transparent 56%)'
                        : undefined,
                  }}
                />
              );
            })}
          </div>

          {tool === 'text' || selectedElement?.type === 'text' ? (
            <div className="flex items-center gap-1">
              <span className="text-slate-400 font-medium mr-1">Size</span>
              {FONT_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => applyFontSizeToSelection(sz)}
                  className={`px-2 py-0.5 rounded font-mono cursor-pointer ${
                    fontSize === sz
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <span className="text-slate-400 font-medium mr-1">Stroke</span>
              {STROKE_WIDTHS.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => applyStrokeWidthToSelection(w)}
                  className={`px-2 py-0.5 rounded font-mono cursor-pointer ${
                    strokeWidth === w
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {w}px
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-1 ml-auto">
            <Grid3X3 className="w-3.5 h-3.5 text-slate-400" />
            {(['dots', 'grid', 'blank'] as WhiteboardBackground[]).map((bg) => (
              <button
                key={bg}
                type="button"
                onClick={() =>
                  onUpdateBoard({
                    ...activeBoard,
                    background: bg,
                    updatedAt: new Date().toISOString(),
                  })
                }
                className={`px-2 py-0.5 rounded capitalize cursor-pointer ${
                  activeBoard.background === bg
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {bg}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 overflow-auto max-h-[70vh] relative shadow-inner">
        <div
          className="relative mx-auto"
          style={{
            width: `${CANVAS_WIDTH * zoom}px`,
            height: `${CANVAS_HEIGHT * zoom}px`,
          }}
        >
          <svg
            ref={svgRef}
            viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
            className={`w-full h-full touch-none select-none ${
              tool === 'select'
                ? 'cursor-default'
                : tool === 'text'
                  ? 'cursor-text'
                  : 'cursor-crosshair'
            }`}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
          >
            <defs>
              <pattern id="wb-dots" width="28" height="28" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1.3" fill={dotColor} />
              </pattern>
              <pattern id="wb-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path
                  d="M 32 0 L 0 0 0 32"
                  fill="none"
                  stroke={gridColor}
                  strokeWidth="1"
                />
              </pattern>
            </defs>

            <rect width={CANVAS_WIDTH} height={CANVAS_HEIGHT} fill={boardBgFill} />
            {activeBoard.background === 'dots' && (
              <rect width={CANVAS_WIDTH} height={CANVAS_HEIGHT} fill="url(#wb-dots)" />
            )}
            {activeBoard.background === 'grid' && (
              <rect width={CANVAS_WIDTH} height={CANVAS_HEIGHT} fill="url(#wb-grid)" />
            )}

            {activeBoard.elements.map((el) => renderElement(el))}
            {dragState &&
              (dragState.kind === 'draw_path' ||
                dragState.kind === 'draw_line' ||
                dragState.kind === 'draw_shape') &&
              renderElement(dragState.element, true)}
            {renderSelectionBox()}
          </svg>

          {/* Inline Text / Sticky / Shape Label Editor Overlay */}
          {editingElement && isBoxElement(editingElement) && (
              <textarea
                autoFocus
                value={editingText}
                onChange={(e) => setEditingText(e.target.value)}
                onBlur={commitEditingText}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    commitEditingText();
                  }
                }}
                placeholder={
                  editingElement.type === 'sticky'
                    ? 'Write your idea...'
                    : editingElement.type === 'text'
                      ? 'Type text...'
                      : 'Add label...'
                }
                style={{
                  position: 'absolute',
                  left: `${(editingElement.x / CANVAS_WIDTH) * 100}%`,
                  top: `${(editingElement.y / CANVAS_HEIGHT) * 100}%`,
                  width: `${(editingElement.width / CANVAS_WIDTH) * 100}%`,
                  height: `${(editingElement.height / CANVAS_HEIGHT) * 100}%`,
                  fontSize: `${(editingElement.type === 'text' ? editingElement.fontSize : 14) * zoom}px`,
                  padding: `${(editingElement.type === 'sticky' ? 12 : 6) * zoom}px`,
                  background:
                    editingElement.type === 'sticky'
                      ? editingElement.fillColor
                      : 'rgba(255,255,255,0.92)',
                  color: editingElement.type === 'text' ? editingElement.color : '#0f172a',
                  textAlign: editingElement.type === 'text' || editingElement.type === 'sticky' ? 'left' : 'center',
                }}
                className="rounded border-2 border-indigo-500 outline-none resize-none shadow-md leading-snug"
              />
            )}
        </div>
      </div>

      {/* Subtle Helper Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-400 dark:text-slate-500">
        <span>
          Double-click any text box, sticky note, or shape to edit text. Drag handles to resize or move endpoints.
        </span>
        <span className="font-mono">
          {activeBoard.elements.length} {activeBoard.elements.length === 1 ? 'item' : 'items'} · Saved locally
        </span>
      </div>
    </div>
  );
}
