export type SelectionKind = "none" | "collections" | "sheets" | "mixed";

export type SelectionState = {
  selectionMode: boolean;
  selectedCollectionIds: string[];
  selectedSheetIds: string[];
};

export function createEmptySelectionState(): SelectionState {
  return {
    selectionMode: false,
    selectedCollectionIds: [],
    selectedSheetIds: [],
  };
}

export function enterCollectionSelection(
  state: SelectionState,
  collectionId: string,
): SelectionState {
  if (state.selectionMode) {
    if (state.selectedCollectionIds.includes(collectionId)) {
      return state;
    }

    return {
      ...state,
      selectedCollectionIds: [...state.selectedCollectionIds, collectionId],
    };
  }

  return {
    selectionMode: true,
    selectedCollectionIds: [collectionId],
    selectedSheetIds: [],
  };
}

export function enterSheetSelection(
  state: SelectionState,
  sheetId: string,
): SelectionState {
  if (state.selectionMode) {
    if (state.selectedSheetIds.includes(sheetId)) {
      return state;
    }

    return {
      ...state,
      selectedSheetIds: [...state.selectedSheetIds, sheetId],
    };
  }

  return {
    selectionMode: true,
    selectedCollectionIds: [],
    selectedSheetIds: [sheetId],
  };
}

export function toggleCollectionSelection(
  state: SelectionState,
  collectionId: string,
): SelectionState {
  const selectedCollectionIds = state.selectedCollectionIds.includes(collectionId)
    ? state.selectedCollectionIds.filter((id) => id !== collectionId)
    : [...state.selectedCollectionIds, collectionId];

  return {
    ...state,
    selectionMode:
      selectedCollectionIds.length > 0 || state.selectedSheetIds.length > 0,
    selectedCollectionIds,
  };
}

export function toggleSheetSelection(
  state: SelectionState,
  sheetId: string,
): SelectionState {
  const selectedSheetIds = state.selectedSheetIds.includes(sheetId)
    ? state.selectedSheetIds.filter((id) => id !== sheetId)
    : [...state.selectedSheetIds, sheetId];

  return {
    ...state,
    selectionMode:
      state.selectedCollectionIds.length > 0 || selectedSheetIds.length > 0,
    selectedSheetIds,
  };
}

export function pruneSelectionState(
  state: SelectionState,
  visibleCollectionIds: string[],
  visibleSheetIds: string[],
): SelectionState {
  const selectedCollectionIds = state.selectedCollectionIds.filter((id) =>
    visibleCollectionIds.includes(id),
  );
  const selectedSheetIds = state.selectedSheetIds.filter((id) =>
    visibleSheetIds.includes(id),
  );

  return {
    ...state,
    selectionMode:
      state.selectionMode &&
      (selectedCollectionIds.length > 0 || selectedSheetIds.length > 0),
    selectedCollectionIds,
    selectedSheetIds,
  };
}

export function getSelectionKind(input: {
  selectedCollectionCount: number;
  selectedSheetCount: number;
}): SelectionKind {
  if (input.selectedCollectionCount > 0 && input.selectedSheetCount > 0) {
    return "mixed";
  }

  if (input.selectedCollectionCount > 0) {
    return "collections";
  }

  if (input.selectedSheetCount > 0) {
    return "sheets";
  }

  return "none";
}
