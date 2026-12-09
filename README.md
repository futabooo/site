# futabooo's site

futabooo's personal site and blog at [futabooo.com](https://futabooo.com), built with [HonoX](https://github.com/honojs/honox) and deployed to Cloudflare Workers.

Pages are pre-rendered to static HTML at build time. The Worker only handles what can't be static, such as the like (clap) counter on each post.

## Tech Stack

- [HonoX](https://github.com/honojs/honox) / [Hono](https://hono.dev/) - Framework (SSG pages + islands, Worker API routes)
- [Vite](https://vite.dev/) - Build tool
- [Tailwind CSS](https://tailwindcss.com/) + [@tailwindcss/typography](https://github.com/tailwindlabs/tailwindcss-typography) - Styling (no component library; grayscale light / dark themes)
- [Geist](https://vercel.com/font) - Font, self-hosted via Fontsource
- [marked](https://marked.js.org/) + [highlight.js](https://highlightjs.org/) - Markdown rendering
- [satori](https://github.com/vercel/satori) + [sharp](https://sharp.pixelplumbing.com/) - OG images generated at build time
- [Pagefind](https://pagefind.app/) - Static search
- [Cloudflare Workers](https://workers.cloudflare.com/) + [D1](https://developers.cloudflare.com/d1/) - Hosting and the like counter
- [Biome](https://biomejs.dev/) - Lint and format

## Getting Started

```sh
bun install
# Create the local D1 tables used by the like counter
bunx wrangler d1 migrations apply futabooo-site --local
bun run dev
```

## Commands

All commands are run from the root of the project:

| Command               | Action                                                        |
| :-------------------- | :------------------------------------------------------------ |
| `bun install`         | Install dependencies                                          |
| `bun run dev`         | Start the dev server at `localhost:5173`                      |
| `bun run build`       | Build the site to `./dist/` (client, SSG + Worker, search index) |
| `bun run preview`     | Preview the build locally with Wrangler (local D1)            |
| `bun run deploy`      | Build and deploy to Cloudflare Workers                        |
| `bun run typecheck`   | Type check (the build doesn't)                                |
| `bunx biome check app` | Lint and format check (`--write` to fix)                     |
| `bun run link-cards`  | Fetch OGP for bare-URL lines in posts into `content/link-cards.json` |

Pull requests run `biome ci`, `bun run typecheck` and `bun run build` on GitHub Actions.

## Writing a Post

Create `content/blog/YYYY-MM-DD-slug/index.md`:

```md
---
title: Post title
description: One-line summary
tags: ["diary"]
pubDate: "2026/12/09"
---
```

Optional frontmatter: `updatedDate`, and `eyeCatchImg` with `eyeCatchAlt`. Put images in the post's `assets/` folder and reference them as `./assets/foo.png`. OG images are generated automatically.

A line that is only a URL becomes a link card. After adding one, run `bun run link-cards` and commit the updated `content/link-cards.json`.

## Project Layout

```
app/
  routes/      File-based routes (pages and /api)
  islands/     Client-side interactive components
  components/  Server-rendered components
  layouts/     Page layouts (blog post)
  lib/         Post loading, resume data, helpers
  style.css    Global styles and color themes
content/blog/  Posts (Markdown)
migrations/    D1 schema
scripts/       Build helper scripts
```

See [CLAUDE.md](./CLAUDE.md) for details on the build pipeline and architecture.
