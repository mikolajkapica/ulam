export function useProblemListUi() {
  const ui = $state({
    isDrawerOpen: false,
    collapsedGroups: {} as Record<string, boolean>,
  });

  function isGroupCollapsed(groupKey: string) {
    return ui.collapsedGroups[groupKey] === true;
  }

  function toggleGroup(groupKey: string) {
    ui.collapsedGroups = {
      ...ui.collapsedGroups,
      [groupKey]: !isGroupCollapsed(groupKey),
    };
  }

  function closeDrawer() {
    ui.isDrawerOpen = false;
  }

  return {
    ui,
    isGroupCollapsed,
    toggleGroup,
    closeDrawer,
  };
}
