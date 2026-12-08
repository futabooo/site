import {
  copyFileSync,
  existsSync,
  globSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { dirname, join, resolve, sep } from 'node:path'
import build from '@hono/vite-build/cloudflare-workers'
import adapter from '@hono/vite-dev-server/cloudflare'
import ssg from '@hono/vite-ssg'
import tailwindcss from '@tailwindcss/vite'
import { default as matter } from 'gray-matter'
import honox from 'honox/vite'
import type { ViteDevServer } from 'vite'
import { defineConfig } from 'vite'
import { generateOGImage } from './app/lib/ogimage'

const entry = './app/server.ts'

// content/blog配下の各記事フォルダ内のassetsをdistにコピーするプラグイン
const copyContentAssets = () => {
  return {
    name: 'copy-content-assets',
    buildStart() {
      // content/blog配下の各記事フォルダ内のassetsをコピー
      const imageFiles = globSync(
        'content/blog/**/assets/**/*.{png,jpg,jpeg,gif,svg,webp}'
      )
      imageFiles.forEach((filePath) => {
        // content/blog/2025-03-19-electricity-usage-2024/assets/image.png
        // → dist/blog/2025-03-19-electricity-usage-2024/assets/image.png
        const relativePath = filePath.replace('content/blog/', 'blog/')
        const destPath = join('dist', relativePath)
        mkdirSync(dirname(destPath), { recursive: true })
        copyFileSync(filePath, destPath)
      })
    },
  }
}

// 開発サーバーでpagefindをサーブするプラグイン
const servePagefind = () => {
  return {
    name: 'serve-pagefind',
    configureServer(server: ViteDevServer) {
      server.middlewares.use(
        '/pagefind',
        (req: IncomingMessage, res: ServerResponse, next: () => void) => {
          // クエリストリングを除去
          const urlPath = (req.url || '').split('?')[0]
          const root = resolve('dist/pagefind')
          const filePath = resolve(root, `.${urlPath}`)
          // ../ で dist/pagefind の外を読ませない
          const isInsideRoot = filePath.startsWith(`${root}${sep}`)
          if (
            isInsideRoot &&
            statSync(filePath, { throwIfNoEntry: false })?.isFile()
          ) {
            const content = readFileSync(filePath)
            const ext = filePath.split('.').pop() || ''
            const mimeTypes: Record<string, string> = {
              js: 'application/javascript',
              css: 'text/css',
              json: 'application/json',
              wasm: 'application/wasm',
              pagefind: 'application/wasm',
              pf_fragment: 'application/octet-stream',
              pf_index: 'application/octet-stream',
              pf_meta: 'application/octet-stream',
            }
            res.setHeader(
              'Content-Type',
              mimeTypes[ext] || 'application/octet-stream'
            )
            res.end(content)
          } else {
            next()
          }
        }
      )
    },
  }
}

// OGP画像を生成するプラグイン
const generateOGImages = () => {
  return {
    name: 'generate-og-images',
    closeBundle: async () => {
      const fontPath = resolve('public/NotoSansJP-SemiBold.ttf')
      const iconPath = resolve('public/ic_futabooo_orenge.jpg')

      // content/blog配下の各記事フォルダを取得
      const markdownFiles = globSync('content/blog/**/index.md')

      for (const filePath of markdownFiles) {
        // 例: 'content/blog/2025-03-19-electricity-usage-2024/index.md'
        // → '2025-03-19-electricity-usage-2024'
        const pathParts = filePath.split('/')
        const slug = pathParts[pathParts.length - 2] || ''

        const raw = readFileSync(filePath, 'utf-8')
        const { data } = matter(raw)
        const title = data.title as string

        if (!title) {
          console.warn(`Skipping OGP generation for ${slug}: no title found`)
          continue
        }

        const destDir = join('dist', 'blog', slug)
        const destPath = join(destDir, 'ogp.png')

        // destDirが存在しない場合は作成
        if (!existsSync(destDir)) {
          mkdirSync(destDir, { recursive: true })
        }

        try {
          const buffer = await generateOGImage(title, fontPath, iconPath)
          writeFileSync(destPath, buffer)
          console.log(`Generated OGP image: ${destPath}`)
        } catch (error) {
          console.error(`Failed to generate OGP image for ${slug}:`, error)
        }
      }

      // 記事以外のページ(トップ・一覧・about・タグ)の既定 og:image。
      // BaseHead の DEFAULT_IMAGE (/ogp.png) が参照する
      const defaultDestPath = join('dist', 'ogp.png')
      const buffer = await generateOGImage(
        "futabooo's Blog",
        fontPath,
        iconPath
      )
      writeFileSync(defaultDestPath, buffer)
      console.log(`Generated OGP image: ${defaultDestPath}`)
    },
  }
}

// 旧サイト(Astro)のURLから現在のURLへの301リダイレクトをdist/_redirectsに生成するプラグイン
// 旧: /blog/{年}/{名前}/ → 新: /blog/{YYYY-MM-DD-名前}/
// 旧: /tags/{小文字・空白はハイフン}/ → 新: /tag/{タグ名}
const generateRedirects = () => {
  return {
    name: 'generate-redirects',
    closeBundle: () => {
      const markdownFiles = globSync('content/blog/**/index.md').sort()
      // 旧パス(末尾スラッシュなし) -> リダイレクト先の候補
      // 旧サイトに存在しなかった記事(例: 同名のretrospectiveが複数)は
      // 旧パスが衝突するため、候補が複数あるものは出力しない
      const candidates = new Map<string, Set<string>>()
      const addCandidate = (from: string, to: string) => {
        const tos = candidates.get(from) ?? new Set<string>()
        tos.add(to)
        candidates.set(from, tos)
      }
      const tags = new Set<string>()

      for (const filePath of markdownFiles) {
        const pathParts = filePath.split('/')
        const slug = pathParts[pathParts.length - 2] || ''
        const matched = slug.match(/^(\d{4})-\d{2}-\d{2}-(.+)$/)
        if (matched) {
          const [, year, name] = matched
          // sitemap/canonicalに合わせて末尾スラッシュなしへ寄せる
          addCandidate(`/blog/${year}/${name}`, `/blog/${slug}`)
          // 2023-12-31(195b59b)以前は年なしの /blog/{name}/ だった
          if (Number(year) <= 2023) {
            addCandidate(`/blog/${name}`, `/blog/${slug}`)
          }
        }

        const raw = readFileSync(filePath, 'utf-8')
        const { data } = matter(raw)
        for (const tag of (data.tags ?? []) as string[]) {
          tags.add(tag)
        }
      }

      for (const tag of [...tags].sort()) {
        const oldSlug = encodeURIComponent(tag.toLowerCase().replace(/ /g, '-'))
        addCandidate(`/tags/${oldSlug}`, `/tag/${encodeURIComponent(tag)}`)
      }

      const lines: string[] = []
      for (const [from, tos] of candidates) {
        if (tos.size !== 1) {
          console.warn(`Skipping ambiguous redirect for ${from}`)
          continue
        }
        const [to] = tos
        // 末尾スラッシュあり/なしの両方をリダイレクト対象にする
        lines.push(`${from}/ ${to} 301`)
        lines.push(`${from} ${to} 301`)
      }

      // 旧タグ一覧ページは現在存在しないのでブログ一覧へ寄せる
      lines.push('/tags/ /blog 301')
      lines.push('/tags /blog 301')

      writeFileSync(join('dist', '_redirects'), `${lines.join('\n')}\n`)
      console.log(`Generated dist/_redirects (${lines.length} rules)`)
    },
  }
}

export default defineConfig({
  resolve: {
    alias: {
      '@components': '/app/components',
      '@layouts': '/app/layouts',
      'highlight.js/styles': resolve('node_modules/highlight.js/styles'),
    },
  },
  server: {
    fs: {
      allow: ['..', 'content', 'dist'],
    },
  },
  ssr: {
    external: ['gray-matter', 'marked', 'highlight.js'],
  },
  optimizeDeps: {
    include: ['gray-matter', 'marked'],
  },
  plugins: [
    servePagefind(),
    honox({
      devServer: { adapter },
      // island のハイドレーション用に /app/client.ts を含める必要がある
      client: { input: ['/app/client.ts', './app/style.css'] },
    }),
    ssg({
      entry,
    }),
    tailwindcss(),
    build(),
    copyContentAssets(),
    generateOGImages(),
    generateRedirects(),
  ],
})
