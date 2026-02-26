type SheetNameSource = {
  id: string;
  name: string;
};

export function useSheetNameEditor({
  source,
}: {
  source: () => SheetNameSource;
}) {
  const initialSource = source();

  const state = $state({
    activeSheetId: initialSource.id,
    isEditing: false,
    isCanceling: false,
    editingName: initialSource.name,
  });

  let inputRef = $state<HTMLInputElement | null>(null);

  function registerInputRef(node: HTMLInputElement) {
    inputRef = node;

    return {
      destroy() {
        if (inputRef === node) {
          inputRef = null;
        }
      },
    };
  }

  function startEditing() {
    state.editingName = source().name;
    state.isEditing = true;
    setTimeout(() => inputRef?.focus(), 0);
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Enter") {
      event.preventDefault();
      inputRef?.blur();
      return;
    }

    if (event.key === "Escape") {
      state.isCanceling = true;
      state.isEditing = false;
      state.editingName = source().name;
      inputRef?.blur();
    }
  }

  async function handleBlur(
    onRename: (newName: string) => boolean | Promise<boolean>,
  ) {
    if (state.isCanceling) {
      state.isCanceling = false;
      return;
    }

    const currentSheet = source();
    const nextName = state.editingName.trim();

    if (!nextName || nextName === currentSheet.name) {
      state.isEditing = false;
      state.editingName = currentSheet.name;
      return;
    }

    const didRename = await onRename(nextName);

    if (didRename) {
      state.isEditing = false;
    }
  }

  $effect(() => {
    const currentSheet = source();

    if (currentSheet.id !== state.activeSheetId) {
      state.activeSheetId = currentSheet.id;
      state.isEditing = false;
      state.isCanceling = false;
      state.editingName = currentSheet.name;
      return;
    }

    if (!state.isEditing && state.editingName !== currentSheet.name) {
      state.editingName = currentSheet.name;
    }
  });

  return {
    state,
    registerInputRef,
    startEditing,
    handleKeydown,
    handleBlur,
  };
}
