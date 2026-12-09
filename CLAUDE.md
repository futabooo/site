# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

futabooo's personal site/blog, built with [HonoX](https://github.com/honojs/honox) and deployed to Cloudflare Workers.

## Commands

| Command | Action |
| :-- | :-- |
| `bun install` | Install dependencies |
| `bun run dev` | Dev server at `localhost:5173` (Vite + Cloudflare adapter via miniflare) |
| `bun run build` | Production build to `./dist/` (see pipeline below) |
| `bun run preview` | Preview the build with `wrangler dev` (local D1) |
| `bun run deploy` | Build + `wrangler deploy` (uses production D1) |
| `bunx biome check app` | Lint + format check. Add `--write` to auto-fix |
| `bun run typecheck` | Type check (`tsc --noEmit`). The build does **not** type-check, so run this after code changes |
| `bun run link-cards` | Fetch OGP for bare-URL lines in blog posts, cache to `content/link-cards.json`. Add `-- --refresh` to refetch everything |

There is **no test suite** in this repo (no test runner configured). On PRs, GitHub Actions (`.github/workflows/check.yaml`) runs `biome ci app scripts vite.config.ts`, `bun run typecheck` and `bun run build`.

**Node version**: managed by mise — `.tool-versions` is the source of truth (Renovate keeps it updated, so don't copy the version number into docs). If you see `No version is set for command node`, the version isn't being picked up — commands can be run with `mise exec -- <cmd>` as a fallback.

## Build pipeline

`bun run build` runs three stages in order (breaking the first breaks hydration silently):

1. `vite build --mode client` — builds the **client bundle**: `/app/client.ts` (island hydration runtime), island chunks, and Tailwind CSS into `dist/static/`. Inputs are set by `client.input` in `vite.config.ts`.
2. `vite build` — SSG pre-render of all pages + the Cloudflare **Worker** bundle (`dist/index.js`).
3. `pagefind --site dist` — builds the static search index from the rendered HTML.

`vite.config.ts` also registers custom plugins: `copyContentAssets` (copies `content/blog/**/assets/**` into `dist`), `generateOGImages` (renders per-article OG images plus the site-wide `/ogp.png` with satori + sharp; the build fails if any image fails), `generateRedirects` (writes `dist/_redirects` for old Astro URLs), and `servePagefind` (serves the pagefind index in dev). `closeBundle` fires once per sub-build, so the build-end plugins go through `runOnceAfterBuild` to run once in stage 2. The OG font lives in `assets/fonts/` (not `public/`) so it isn't deployed.

## Architecture

**HonoX + SSG + Workers hybrid.** Pages are statically pre-rendered to HTML and served as Cloudflare static assets, while the Worker (`dist/index.js`, entry `app/server.ts`) runs for any path that doesn't match a static asset — this is how runtime API routes work. File-based routing lives in `app/routes/`.

**Content loading is build-time.** `app/lib/blog.ts` loads every `content/blog/**/index.md` via `import.meta.glob({ eager: true })`, so all posts are **inlined into the Worker bundle**. This means `allPosts` / `getPostById` are available at runtime without filesystem access — safe to call from Worker API routes. Each article is validated against a Zod schema (`blogPostMetaDataSchema`): `tags` requires ≥1 entry, and if `eyeCatchImg` is set then `eyeCatchAlt` is required. Resume data (for `/about`) lives as a typed, Zod-validated TS module in `app/lib/resume.ts`.

**Resume / About.** `app/lib/resume.ts` is the single source for both `/about` (web layout, `@components/resume/ResumeWeb`) and `/about/resume` (A4 print layout, `@components/resume/ResumePrint`). The print page uses its own `app/routes/about/_renderer.tsx` (no navbar/footer, `light` theme fixed, `noindex`, `@page` A4 CSS); the PDF is made by the browser's "Save as PDF" — there is no build-time PDF generation.

**Bare-URL lines become link cards.** `marked.parse` in `app/lib/blog.ts` is synchronous and runs at module load, so OGP can't be fetched during the build itself. Instead a line that's just a URL (nothing else in the paragraph, not `[text](url)`, not inside a list) is rendered as a card (`.rlc-*` classes in `app/style.css`) using metadata pre-fetched into `content/link-cards.json` by `scripts/fetch-link-cards.ts` — run `bun run link-cards` after adding one and commit the updated JSON. A URL with no cache entry just renders as a normal link. Detection logic lives in `app/lib/link-card.ts` (`getBareLinkHref`), shared by both the fetch script and the marked renderer override.

**Routes that touch the filesystem only work in dev.** `app/routes/blog/[slug]/assets/[filename].tsx` reads files via `node:fs`; in production those assets are served statically from `dist` (copied by the build plugin). Don't rely on fs in routes that need to run in the deployed Worker.

**Static vs. runtime routes.** Pages use `ssgParams` (e.g. `app/routes/blog/[slug].tsx`) to enumerate slugs for pre-rendering. A dynamic route **without** `ssgParams` (e.g. `app/routes/api/likes/[slug].ts`) is not pre-rendered and instead runs in the Worker at request time. Follow HonoX conventions: `export default createRoute(...)` handles GET, `export const POST = createRoute(...)` handles other methods.

**Home timeline.** `/` renders a plain fallback server-side (the newest 5 posts, a link to `/blog` and the tag list), and `app/islands/Timeline.tsx` replaces it with a 3D scroll-through timeline. An inline script at the top of `app/routes/index.tsx` adds `timeline-3d` to `<html>` unless `prefers-reduced-motion` is set; CSS then hides that fallback (`.home-list`) and the footer, and the island adds `timeline-ready` when it mounts. If the island hasn't mounted within 4s the script removes `timeline-3d`, so the fallback is what no-JS, reduced motion and load failures show. Styles live under `.tl-*` / `.timeline-3d` in `app/style.css`.

**Islands (client interactivity).** Interactive components go in `app/islands/` as default exports using `hono/jsx` hooks; they render server-side with a `<honox-island>` marker and are hydrated by `app/client.ts` (`createClient()`). **Gotcha:** islands only hydrate if `/app/client.ts` is included in `client.input` in `vite.config.ts`. Some interactive bits (Search, ThemeChange) are instead plain inline `<script>` in components rather than islands.

**Cloudflare bindings.** Declared in `wrangler.jsonc` and typed in `app/global.d.ts` under `interface Env { Bindings }`. `DB` is the site-wide D1 database `futabooo-site`; per-article like/clap counts live in its `likes` table (`slug` PK, `count`), and `/api/likes/[slug]` increments with a single `INSERT ... ON CONFLICT DO UPDATE ... RETURNING` so concurrent claps are not lost. Schema changes go in `migrations/` as numbered SQL files: apply with `bunx wrangler d1 migrations apply futabooo-site --local` before using it in `dev`/`preview` (local state lives in `.wrangler/state`), and with `--remote` before deploying. `LIKES_RATE_LIMITER` (Workers Rate Limiting binding) caps how many claps one IP can add to one article per minute, counted approximately per Cloudflare location; the API returns 429 and the client retries later. The D1 `database_id` in `wrangler.jsonc` is a resource identifier, not a secret (safe to commit).

## Conventions

- **Path aliases**: `@components/*` → `app/components/*.tsx`, `@layouts/*` → `app/layouts/*.tsx`.
- **Styling**: Tailwind CSS v4, no component library. Global styles in `app/style.css`; article body uses `@tailwindcss/typography` (`prose`, recolored there). The look is grayscale-only: colors are CSS variables defined once with `light-dark()` and exposed as Tailwind colors (`base-100/200/300`, `base-content`, `sub`, `faint`, `line`, `accent`). `data-theme` on `<html>` (`light` / `dark`, saved in `localStorage.theme`) pins `color-scheme`, so the same variables switch; without JS they follow the OS. Use the `dark:` variant (keyed on `data-theme`) for anything else that must differ. Font is self-hosted Geist (`@fontsource-variable/geist`); Japanese falls back to system fonts. Markdown headings render one level down (`#` → h2) because the page h1 is the post title.
- **JSX runtime**: `hono/jsx` (server) / `hono/jsx/dom` (islands). Use `class=`, not `className=`.
- **Formatting (Biome)**: single quotes (incl. JSX), no semicolons, es5 trailing commas, 80-col, 2-space indent. Imports are auto-organized — keep them sorted.

## Adding a blog post

Create `content/blog/YYYY-MM-DD-slug/index.md` with frontmatter (`title`, `description`, `tags`, `pubDate`; optional `updatedDate`, `eyeCatchImg`+`eyeCatchAlt`). Place images in that folder's `assets/` and reference them as `./assets/foo.png` (rewritten to `/blog/{slug}/assets/foo.png` at render). The slug is the directory name; OG images are generated automatically at build time. If the post has a line that's just a URL, run `bun run link-cards` and commit the resulting `content/link-cards.json` change so it renders as a link card instead of a plain link.
