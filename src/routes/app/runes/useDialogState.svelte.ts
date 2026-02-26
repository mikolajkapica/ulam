export function useDialogState(initialOpen = false) {
  const state = $state({
    isOpen: initialOpen,
  });

  function open() {
    state.isOpen = true;
  }

  function close() {
    state.isOpen = false;
  }

  function toggle() {
    state.isOpen = !state.isOpen;
  }

  function onOpenChange(isOpen: boolean) {
    state.isOpen = isOpen;
  }

  return {
    state,
    open,
    close,
    toggle,
    onOpenChange,
  };
}
