<script lang="ts">
  import * as ContextMenu from "$lib/components/ui/context-menu/index.js";
  import { getTextbookColorById } from "$lib/utils";
  import type { CollectionWithCounts } from "$lib/api";

  const {
    collection,
    onNavigate = () => {},
    onRename = () => {},
    onChangeColor = () => {},
    onDelete = () => {},
  } = $props<{
    collection: CollectionWithCounts;
    onNavigate?: (collectionId: string) => void;
    onRename?: (collection: CollectionWithCounts) => void;
    onChangeColor?: (collection: CollectionWithCounts) => void;
    onDelete?: (collection: CollectionWithCounts) => void;
  }>();

  const colors = $derived(getTextbookColorById(collection.color));
  const isCustomColor = $derived(colors.isCustom || false);
</script>

<ContextMenu.Root>
  <ContextMenu.Trigger
    class="textbook group cursor-pointer"
    onclick={() => onNavigate(collection.id)}
  >
    <div
      class="textbook-spine {isCustomColor ? '' : colors.spine}"
      style={isCustomColor ? `background-color: ${colors.spine}` : ""}
    >
      <span class="textbook-spine-text">{collection.name}</span>
    </div>

    <div
      class="textbook-cover {isCustomColor
        ? ''
        : `bg-linear-to-br ${colors.bg}`}"
      style={isCustomColor
        ? `background: linear-gradient(to bottom right, ${colors.bg.split(",")[0]}, ${colors.bg.split(",")[1]})`
        : ""}
    >
      <div class="textbook-border"></div>

      <div class="textbook-content">
        <h3
          class="textbook-title {isCustomColor ? '' : colors.accent}"
          style={isCustomColor ? `color: ${colors.accent}` : ""}
        >
          {collection.name}
        </h3>
        <div
          class="textbook-meta {isCustomColor ? '' : colors.accent}"
          style={isCustomColor ? `color: ${colors.accent}` : ""}
        >
          {collection.sheetCount} sheet{collection.sheetCount !== 1 ? "s" : ""}
        </div>
      </div>

      <div
        class="textbook-stripe {isCustomColor ? '' : colors.spine}"
        style={isCustomColor ? `background-color: ${colors.spine}` : ""}
      ></div>
    </div>

    <div class="textbook-pages"></div>
  </ContextMenu.Trigger>
  <ContextMenu.Content class="w-48">
    <ContextMenu.Item
      onclick={() => onRename(collection)}
      onkeydown={(e) => {
        if (e.key === "Enter") onRename(collection);
      }}
    >
      Rename
    </ContextMenu.Item>
    <ContextMenu.Item
      onclick={() => onChangeColor(collection)}
      onkeydown={(e) => {
        if (e.key === "Enter") onChangeColor(collection);
      }}
    >
      Change color
    </ContextMenu.Item>
    <ContextMenu.Item
      onclick={() => onDelete(collection)}
      onkeydown={(e) => {
        if (e.key === "Enter") onDelete(collection);
      }}
    >
      Delete
    </ContextMenu.Item>
  </ContextMenu.Content>
</ContextMenu.Root>

<style>
  :global(.textbook) {
    position: relative;
    perspective: 1000px;
    width: 100%;
    height: 280px;
    transform-style: preserve-3d;
  }

  .textbook-spine {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 24px;
    border-radius: 4px 0 0 4px;
    transform: rotateY(-30deg) translateX(-12px);
    transform-origin: right center;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: inset -2px 0 4px rgba(0, 0, 0, 0.3);
    transition: transform 0.3s ease;
  }

  .textbook-spine-text {
    writing-mode: vertical-rl;
    text-orientation: mixed;
    transform: rotate(180deg);
    font-size: 0.65rem;
    font-weight: 600;
    color: rgba(255, 255, 255, 0.9);
    text-transform: uppercase;
    letter-spacing: 0.1em;
    max-height: 90%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .textbook-cover {
    position: absolute;
    inset: 0;
    left: 12px;
    border-radius: 2px 8px 8px 2px;
    box-shadow:
      0 4px 6px -1px rgba(0, 0, 0, 0.1),
      0 2px 4px -2px rgba(0, 0, 0, 0.1),
      inset 0 1px 0 rgba(255, 255, 255, 0.1);
    overflow: hidden;
    transition:
      transform 0.3s ease,
      box-shadow 0.3s ease;
  }

  :global(.textbook:hover) .textbook-cover {
    transform: rotateY(-5deg) translateX(4px);
    box-shadow:
      0 10px 15px -3px rgba(0, 0, 0, 0.2),
      0 4px 6px -4px rgba(0, 0, 0, 0.1),
      inset 0 1px 0 rgba(255, 255, 255, 0.1);
  }

  :global(.textbook:hover) .textbook-spine {
    transform: rotateY(-25deg) translateX(-10px);
  }

  .textbook-border {
    position: absolute;
    inset: 8px;
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 4px;
    pointer-events: none;
  }

  .textbook-content {
    position: absolute;
    inset: 24px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    text-align: center;
  }

  .textbook-title {
    font-size: 0.875rem;
    font-weight: 700;
    line-height: 1.3;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    max-width: 100%;
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 4;
    line-clamp: 4;
    -webkit-box-orient: vertical;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
  }

  .textbook-meta {
    margin-top: 12px;
    font-size: 0.7rem;
    font-weight: 500;
    opacity: 0.8;
    letter-spacing: 0.05em;
  }

  .textbook-stripe {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 24px;
    opacity: 0.6;
  }

  .textbook-pages {
    position: absolute;
    right: 0;
    top: 4px;
    bottom: 4px;
    width: 8px;
    background: repeating-linear-gradient(
      to bottom,
      #f5f5f4 0px,
      #f5f5f4 1px,
      #e7e5e4 1px,
      #e7e5e4 2px
    );
    border-radius: 0 4px 4px 0;
    transform: translateX(4px);
    opacity: 0.8;
  }

  :global(.dark) .textbook-pages {
    background: repeating-linear-gradient(
      to bottom,
      #44403c 0px,
      #44403c 1px,
      #292524 1px,
      #292524 2px
    );
  }
</style>
