<script lang="ts">
  const {
    uploading = false,
    label = "Upload new",
    minHeightClass = "min-h-90",
    onClick = () => {},
  } = $props<{
    uploading?: boolean;
    label?: string;
    minHeightClass?: string;
    onClick?: () => void;
  }>();
</script>

<button
  onclick={onClick}
  disabled={uploading}
  class={`group flex flex-col items-center justify-center rounded-lg border border-dashed bg-card text-muted-foreground ${minHeightClass} transition-colors hover:bg-accent/50 hover:text-foreground hover:border-solid disabled:opacity-50 disabled:pointer-events-none cursor-pointer`}
>
  {#if uploading}
    <svg
      class="size-5 animate-spin"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle
        class="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        stroke-width="4"
      ></circle>
      <path
        class="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      ></path>
    </svg>
    <span class="text-xs mt-2">Uploading...</span>
  {:else}
    <svg
      xmlns="http://www.w3.org/2000/svg"
      class="size-5"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      stroke-width="2"
    >
      <path
        stroke-linecap="round"
        stroke-linejoin="round"
        d="M12 4.5v15m7.5-7.5h-15"
      />
    </svg>
    <span class="text-xs mt-2">{label}</span>
  {/if}
</button>
