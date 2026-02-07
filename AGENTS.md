# Ulam Project

## Essential Commands

```bash
# Before committing
bun run format
bun run lint -- --fix
bun run check

# Development
bun run dev           # Start dev server (local D1 auto-created)
bun run build         # Build for production
bun run preview       # Preview production build
bun run test          # Run tests

# Verification (Recommended after changes)
# Always run Chrome DevTools MCP server if available to verify no errors:
bun x chrome-devtools-mcp@latest
# Then navigate to http://localhost:5173 and check console/network tabs

# Database (Cloudflare D1 + Drizzle ORM)
bun run db:generate           # Generate migrations from schema
bun run db:local:apply        # Apply migrations locally
bun run db:remote:apply       # Apply migrations to production
bun run db:studio             # Open Drizzle Studio UI
bunx wrangler d1 execute ulam-db --local --command "SELECT * FROM sheets"

# Add shadcn components
bun x shadcn-svelte@latest add <component-name> -y
```

## Code Style

### TypeScript & Svelte

- Svelte 5 with TypeScript, `$props()` syntax
- Use `$lib` alias: `import { cn } from "$lib/utils"`
- shadcn components: `src/lib/components/ui/`
- Tailwind Variants for styling, `cn()` for conditional classes

### API Routes

- Valibot for schema validation
- Handle errors with proper HTTP status codes
- Support mock responses: `env.MOCK_AI === "true"`

### Database

- Cloudflare D1 with Drizzle ORM
- Schema: `src/lib/db/schema.ts`
- Service: `src/lib/db/index.ts`
- Local and production databases are separate

### Naming

- Components: PascalCase (`ProblemList.svelte`)
- Functions/variables: camelCase
- Constants: UPPER_SNAKE_CASE
- Files: kebab-case for routes, PascalCase for components

## Project Notes

- **AI**: OpenAI & Google Gemini APIs with structured LLM calls
- **Math**: KaTeX for rendering, marked for Markdown
- **Deployment**: Cloudflare Pages with SvelteKit adapter
- **Git**: Husky pre-commit hooks run format/lint

## Available Tools

- **Chrome DevTools**: Use `chrome-devtools` MCP server for browser automation, performance analysis, and debugging. Includes tools like `take_screenshot`, `performance_analyze_insight`, `navigate_page`, `click`, `fill`, and more.
