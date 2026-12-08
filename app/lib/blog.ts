import { default as matter } from 'gray-matter'
import hljs from 'highlight.js'
import { Marked } from 'marked'
import { markedHighlight } from 'marked-highlight'
import { z } from 'zod'
import linkCardsJson from '../../content/link-cards.json'
import { parseJstDate } from './date'
import {
  getBareLinkHref,
  isLinkCardMeta,
  type LinkCardCache,
  renderLinkCard,
} from './link-card'

export interface BlogPost {
  id: string
  data: BlogPostMetaData
  html: string
}

export interface BlogPostMetaData {
  title: string
  description: string
  tags: string[]
  pubDate: Date
  updatedDate?: Date
  eyeCatchImg?: string
  eyeCatchAlt?: string
}

const jstDateSchema = z.string().transform((value, ctx) => {
  const date = parseJstDate(value)
  if (!date) {
    ctx.addIssue({
      code: 'custom',
      message: `日付は YYYY/MM/DD 形式の実在する日付で指定してください: ${value}`,
    })
    return z.NEVER
  }
  return date
})

const blogPostMetaDataSchema = z
  .object({
    title: z.string().min(1, 'タイトルは必須です'),
    description: z.string().min(1, '説明は必須です'),
    tags: z
      .array(z.string().min(1, '空のタグは指定できません'))
      .min(1, 'タグは最低1つ必要です'),
    pubDate: jstDateSchema,
    updatedDate: jstDateSchema.optional(),
    eyeCatchImg: z.string().optional(),
    eyeCatchAlt: z.string().optional(),
  })
  // updateDate のような typo を黙って無視しない
  .strict()
  .refine(
    (data) => {
      if (data.eyeCatchImg && !data.eyeCatchAlt) {
        return false
      }
      return true
    },
    {
      message: 'eyeCatchImgが設定されている場合、eyeCatchAltは必須です',
      path: ['eyeCatchAlt'],
    }
  )

const linkCards = linkCardsJson as LinkCardCache

const marked = new Marked(
  markedHighlight({
    emptyLangClass: 'hljs',
    langPrefix: 'hljs language-',
    highlight(code, lang) {
      const language = hljs.getLanguage(lang) ? lang : 'plaintext'
      return hljs.highlight(code, { language }).value
    },
  })
)

// URLだけの行をリンクカードに変換する
// 対象URLのOGPは `bun run link-cards` で事前取得し content/link-cards.json に
// キャッシュしてある。キャッシュに無いURLは通常のリンクとして描画する。
marked.use({
  // ページの h1 は記事タイトルなので、本文の見出しは一段下げる(# → h2、## → h3)
  walkTokens(token) {
    if (token.type === 'heading') token.depth = Math.min(token.depth + 1, 6)
  },
  renderer: {
    paragraph(token) {
      const href = getBareLinkHref(token)
      if (!href) return false
      const meta = linkCards[href]
      if (!isLinkCardMeta(meta)) return false
      return renderLinkCard(meta)
    },
  },
})

// viteのbuild時にすべてのindex.mdファイルを読み込む
const markdownFiles = import.meta.glob<string>(
  '../../content/blog/**/index.md',
  {
    eager: true,
    query: '?raw',
    import: 'default',
  }
)

export const allPosts: BlogPost[] = Object.entries(markdownFiles)
  .map(([filePath, raw]) => {
    // 例: '../../content/blog/2025-03-19-electricity-usage-2024/index.md'
    // → '2025-03-19-electricity-usage-2024'
    const pathParts = filePath.split('/')
    const slug = pathParts[pathParts.length - 2] || ''
    const { data, content } = matter(raw)
    const parsed = blogPostMetaDataSchema.safeParse(data)
    if (!parsed.success) {
      // どの記事の frontmatter が不正かをエラーに含める
      throw new Error(
        `Invalid frontmatter in content/blog/${slug}/index.md\n${z.prettifyError(parsed.error)}`
      )
    }
    const validatedMetaData = parsed.data
    const html = marked.parse(content, { async: false })

    return {
      id: slug,
      data: validatedMetaData,
      html: html,
    }
  })
  .sort((a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime())

export const allTags = [...new Set(allPosts.flatMap((post) => post.data.tags))]

// タグごとの記事数(並びは allTags と同じ)
export const allTagCounts = allTags.map((name) => ({
  name,
  count: allPosts.filter((post) => post.data.tags.includes(name)).length,
}))

export function getPostById(id: string) {
  return allPosts.find((post) => post.id === id) || null
}

export function getPostsByTag(tag: string) {
  return allPosts.filter((post) => post.data.tags.includes(tag))
}
