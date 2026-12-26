import { useRef, type PointerEvent, type RefObject } from 'react';

const DRAG_STARTS_AFTER_PX = 10;

/**
 * Makes a tile draggable onto a target. Tapping still works, because dragging
 * is hard for some children, and so do the keyboard and switch controls.
 */
export function useDragToTarget(target: RefObject<HTMLElement | null>, onDrop: (touchedAt: number) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);

  function release(event: PointerEvent<HTMLElement>) {
    start.current = null;
    event.currentTarget.style.transform = '';
    event.currentTarget.classList.remove('dragging');
  }

  return {
    /** True once after a drag, so the click that follows it is not counted as a tap. */
    wasDrag: () => {
      const value = dragged.current;
      dragged.current = false;
      return value;
    },
    handlers: {
      onPointerDown(event: PointerEvent<HTMLElement>) {
        dragged.current = false;
        start.current = { x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
      },
      onPointerMove(event: PointerEvent<HTMLElement>) {
        if (!start.current) return;
        const dx = event.clientX - start.current.x;
        const dy = event.clientY - start.current.y;
        if (!dragged.current && Math.hypot(dx, dy) < DRAG_STARTS_AFTER_PX) return;
        dragged.current = true;
        event.currentTarget.classList.add('dragging');
        event.currentTarget.style.transform = `translate(${dx}px, ${dy}px)`;
      },
      onPointerUp(event: PointerEvent<HTMLElement>) {
        const wasDragging = dragged.current;
        release(event);
        const box = target.current?.getBoundingClientRect();
        if (!wasDragging || !box) return;
        const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
        if (inside) onDrop(event.timeStamp);
      },
      onPointerCancel: release,
    },
  };
}
