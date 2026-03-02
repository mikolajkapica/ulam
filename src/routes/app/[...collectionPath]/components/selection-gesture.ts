type SelectionGestureInput = {
  isSelectionMode: () => boolean;
  onEnterSelection: (id: string) => void;
  onToggleSelection: (id: string) => void;
  longPressMs?: number;
  longPressMoveThresholdPx?: number;
  clickSuppressionWindowMs?: number;
};

type PendingLongPress = {
  id: string;
  startX: number;
  startY: number;
};

export function createSelectionGestureController(input: SelectionGestureInput) {
  const longPressMs = input.longPressMs ?? 420;
  const longPressMoveThresholdPx = input.longPressMoveThresholdPx ?? 12;
  const clickSuppressionWindowMs = input.clickSuppressionWindowMs ?? 300;

  let suppressClickId: string | null = null;
  let suppressClickResetTimer: ReturnType<typeof setTimeout> | null = null;
  let pendingLongPress: PendingLongPress | null = null;
  let longPressTimer: ReturnType<typeof setTimeout> | null = null;

  function clearLongPressTimer() {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
    pendingLongPress = null;
  }

  function clearClickSuppressionResetTimer() {
    if (suppressClickResetTimer) {
      clearTimeout(suppressClickResetTimer);
      suppressClickResetTimer = null;
    }
  }

  function scheduleClickSuppressionReset(id: string) {
    clearClickSuppressionResetTimer();
    suppressClickResetTimer = setTimeout(() => {
      if (suppressClickId === id) {
        suppressClickId = null;
      }
      suppressClickResetTimer = null;
    }, clickSuppressionWindowMs);
  }

  function handlePointerDown(event: PointerEvent, id: string) {
    if (event.button !== 0) {
      return;
    }

    clearLongPressTimer();
    pendingLongPress = {
      id,
      startX: event.clientX,
      startY: event.clientY,
    };

    longPressTimer = setTimeout(() => {
      if (pendingLongPress?.id !== id) {
        return;
      }

      input.onEnterSelection(id);
      suppressClickId = id;
      scheduleClickSuppressionReset(id);
      clearLongPressTimer();
    }, longPressMs);
  }

  function handlePointerMove(event: PointerEvent) {
    if (!pendingLongPress) {
      return;
    }

    const horizontalMove = event.clientX - pendingLongPress.startX;
    const verticalMove = event.clientY - pendingLongPress.startY;
    const moveDistance = Math.hypot(horizontalMove, verticalMove);
    if (moveDistance > longPressMoveThresholdPx) {
      clearLongPressTimer();
    }
  }

  function handleClick(event: MouseEvent, id: string) {
    if (suppressClickId === id) {
      event.preventDefault();
      suppressClickId = null;
      clearClickSuppressionResetTimer();
      return;
    }

    if (!input.isSelectionMode()) {
      return;
    }

    event.preventDefault();
    input.onToggleSelection(id);
  }

  function handleKeydown(event: KeyboardEvent, id: string) {
    if (!input.isSelectionMode()) {
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      input.onToggleSelection(id);
    }
  }

  function destroy() {
    clearLongPressTimer();
    clearClickSuppressionResetTimer();
  }

  return {
    clearLongPressTimer,
    destroy,
    handleClick,
    handleKeydown,
    handlePointerDown,
    handlePointerMove,
  };
}
