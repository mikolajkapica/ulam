# Ulam

Commit with an appropriate message after full and successful run. Don't push.

```bash
# Migrating database
bun drizzle-kit generate
bun wrangler d1 migrations apply ulam-db --local

# Add shadcn components
bun x shadcn-svelte@latest add <component-name> -y
```
