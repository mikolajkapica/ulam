# Ulam

```bash
# Before committing
bun run check

# Migrating database
bun drizzle-kit generate
bun wrangler d1 migrations apply ulam-db --local

# Add shadcn components
bun x shadcn-svelte@latest add <component-name> -y
```
