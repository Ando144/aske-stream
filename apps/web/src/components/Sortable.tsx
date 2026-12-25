import { useState, type ReactNode } from 'react';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { windowSlots } from '../lib/windowing';
import { useWindowedRows } from './useWindowedRows';

interface Props<T> {
  items: T[];
  /** Must be unique per row (lists may contain the same song twice). */
  keyOf: (item: T, index: number) => string;
  onMove: (from: number, to: number) => void;
  render: (item: T, index: number, handle: ReactNode) => ReactNode;
  handleLabel: string;
  /** Draws only the rows near the screen; for long lists of equal rows that scroll in `.main`. */
  windowed?: boolean;
}

/**
 * Drag-to-reorder list. Only the ⠿ handle starts a drag, so the list still
 * scrolls normally with a finger; keyboard users can move rows with space + arrows.
 */
export function SortableList<T>({
  items,
  keyOf,
  onMove,
  render,
  handleLabel,
  windowed = false,
}: Props<T>) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const keys = items.map((item, i) => keyOf(item, i));
  const [dragged, setDragged] = useState<string | null>(null);
  const rows = useWindowedRows(items.length, { rowSelector: '.sortable-row', enabled: windowed });
  const slots = windowSlots(rows, items.length, dragged === null ? null : keys.indexOf(dragged));

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragged(null);
    if (!over || active.id === over.id) return;
    const from = keys.indexOf(String(active.id));
    const to = keys.indexOf(String(over.id));
    if (from >= 0 && to >= 0) onMove(from, to);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={({ active }) => setDragged(String(active.id))}
      onDragCancel={() => setDragged(null)}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={keys} strategy={verticalListSortingStrategy}>
        <div ref={rows.listRef}>
          {slots.map((slot) =>
            'gap' in slot ? (
              <div key={slot.gap} style={{ height: slot.rows * rows.rowHeight }} aria-hidden />
            ) : (
              <SortableRow key={keys[slot.row]} id={keys[slot.row]!} handleLabel={handleLabel}>
                {(handle) => render(items[slot.row]!, slot.row, handle)}
              </SortableRow>
            ),
          )}
        </div>
      </SortableContext>
    </DndContext>
  );
}

function SortableRow({
  id,
  handleLabel,
  children,
}: {
  id: string;
  handleLabel: string;
  children: (handle: ReactNode) => ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  const handle = (
    <button
      ref={setActivatorNodeRef}
      className="icon-btn drag-handle"
      aria-label={handleLabel}
      {...attributes}
      {...listeners}
    >
      <GripVertical size={18} />
    </button>
  );
  return (
    <div
      ref={setNodeRef}
      className={`sortable-row${isDragging ? ' dragging' : ''}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      {children(handle)}
    </div>
  );
}
