<script lang="ts">
  import { cn } from "$lib/utils";

  let {
    href,
    statement,
    active = false,
    onClick,
  } = $props<{
    href: string;
    statement: string;
    active?: boolean;
    onClick?: () => void;
  }>();
</script>

<a
  {href}
  onclick={onClick}
  class={cn(
    "block w-full text-left p-4 pr-0 hover:bg-accent/50",
    active && "bg-accent",
  )}
>
  <p class="text-sm overflow-hidden whitespace-nowrap">
    {statement}
  </p>
</a>
