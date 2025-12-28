# Ulam

You should help build Ulam: a math help tool that utilizes the power of LLM to help understand, guide and solve math problems.

## App Overview

We should have 3 main sections:

- Left (1/3 screen): Input area where users can drop their files with (single or multiple) math problems (PDF, images, text)
- Right (2/3 screen): Chat area where users can interact with the bot to solve problems step by step. First we should only the question should be shown here. There should be a way to ask for hints, steps, and final solution, as well as a way to upload user's own solution to get feedback on it. The bot's response should be selectable with easy way to ask for more details via a tooltip.

There should also be a place to find theoroems and formulas to remember, accumulated from solved problems.

## Stack & key tech:

- Framework: SvelteKit
- Styling: Tailwind CSS
- Components: shadcn-svelte
- Lint & format: ESLint + Prettier
- Type checks: `svelte-check` (TypeScript)

## Key files:

- Components: `src/lib/components/*`
- Styles: `src/app.css`
- Server endpoints: `src/routes/api/`
- Project scripts: `package.json`

## Useful commands (use `bun`):

- Install: `bun install`
- Dev: `bun run dev`
- Build: `bun run build`
- Preview: `bun run preview`
- Type & Svelte checks: `bun run check`
- Lint: `bun run lint` (`eslint . --ext .js,.ts,.svelte`)
- Format: `bun run format` (`prettier --write .`)

## Conventions:

- Use only Tailwind but as little classes as possible
- Keep changes minimal and run the checks above before submitting PRs.
