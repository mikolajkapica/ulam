<script lang="ts">
  import { page } from "$app/state";
  import CollectionView from "$lib/collections/CollectionView.svelte";
</script>

<CollectionView collectionPath={"/" + (page.params.collectionPath ?? "")} />
