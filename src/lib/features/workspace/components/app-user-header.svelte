<script lang="ts">
  import type { Snippet } from "svelte";
  import UserMenu from "$lib/features/account/components/user-menu.svelte";

  type UserLike = {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };

  let {
    user,
    children,
  }: {
    user: UserLike | null;
    children: Snippet;
  } = $props();
</script>

<div class="flex items-center justify-between gap-4">
  <div class="min-w-0">
    {@render children()}
  </div>
  <UserMenu {user} />
</div>


