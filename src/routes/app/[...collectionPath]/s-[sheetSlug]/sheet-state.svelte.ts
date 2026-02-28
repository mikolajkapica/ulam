import type { SheetState as SheetStateType } from "$lib/domain";
import { setContext, getContext } from "svelte";

type ProblemGroup = {
  key: string;
  label: string;
  problemIds: string[];
};

class SheetState {
  problemGroups = $state<ProblemGroup[]>([]);
  state = $state<SheetStateType>();

  constructor(problemGroups: ProblemGroup[], state: SheetStateType) {
    this.problemGroups = problemGroups;
    this.state = state;
  }
}

const SHEET_KEY = Symbol("SHEET");

export function setSheetState(sheetState: SheetState) {
  setContext(SHEET_KEY, sheetState);
}

export function getSheetState() {
  return getContext<ReturnType<typeof setSheetState>>(SHEET_KEY);
}
