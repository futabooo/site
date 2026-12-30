import type { BlogPost } from '../lib/blog'
import { toJstDateString } from '../lib/date'
import { PostLink } from './PostLink'
import { TagBadge } from './TagBadge'

interface Props {
  posts: BlogPost[]
}

// 投稿日(JST)の年ごとにまとめる。posts は新しい順で渡される前提で、順序はそのまま保つ
export const groupByYear = (posts: BlogPost[]) => {
  const groups = new Map<string, BlogPost[]>()
  for (const post of posts) {
    const year = toJstDateString(post.data.pubDate).slice(0, 4)
    groups.set(year, [...(groups.get(year) ?? []), post])
  }
  return [...groups]
}

// 年が見出しにあるので、行には月日だけ出す(例: 11.09)
export const monthDay = (date: Date) =>
  toJstDateString(date).slice(5).replace('-', '.')

export const PostList = ({ posts }: Props) => (
  <div>
    {groupByYear(posts).map(([year, yearPosts]) => (
      <section class='grid grid-cols-[64px_1fr] max-sm:grid-cols-1 py-3 border-t border-line first:border-t-0'>
        <h2 class='text-sm text-faint pt-1.5 tabular-nums font-normal'>
          {year}
        </h2>
        <ul>
          {yearPosts.map((post) => (
            <li class='group relative -mx-3 px-3 py-1.5 rounded-lg transition-colors hover:bg-base-200 has-[[data-post-link]:active]:bg-base-300 has-[[data-post-link]:active]:duration-0'>
              <div class='flex justify-between gap-5'>
                <div>
                  <PostLink post={post} />
                </div>
                <time
                  datetime={toJstDateString(post.data.pubDate)}
                  class='text-sm text-faint tabular-nums whitespace-nowrap pt-0.5'
                >
                  {monthDay(post.data.pubDate)}
                </time>
              </div>
              <div class='flex flex-wrap gap-x-3 text-[13px] text-faint [&_a]:relative'>
                {post.data.tags.map((tag) => (
                  <TagBadge name={tag} />
                ))}
              </div>
            </li>
          ))}
        </ul>
      </section>
    ))}
  </div>
)
