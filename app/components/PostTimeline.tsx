import type { BlogPost } from '../lib/blog'
import { toJstDateString } from '../lib/date'
import { PostLink } from './PostLink'
import { groupByYear, monthDay } from './PostList'
import { TagBadge } from './TagBadge'

interface Props {
  posts: BlogPost[]
}

// トップの縦タイムライン。左の線に沿って新しい順に並べ、年の変わり目に見出しを挟む
export const PostTimeline = ({ posts }: Props) => (
  <div class='ml-1 border-l border-line'>
    {groupByYear(posts).map(([year, yearPosts]) => (
      <section class='mt-10 first:mt-0'>
        <h3 class='pl-6 text-2xl font-light leading-none tabular-nums'>
          {year}
        </h3>
        <ul class='mt-3'>
          {yearPosts.map((post) => (
            <li class='group relative -mr-3 ml-3 mb-1 px-3 py-3 rounded-lg transition-colors hover:bg-base-200 has-[[data-post-link]:active]:bg-base-300 has-[[data-post-link]:active]:duration-0'>
              <span
                aria-hidden='true'
                class='absolute -left-[17px] top-[19px] size-[9px] rounded-full border border-faint bg-base-100 transition-colors group-hover:border-base-content group-hover:bg-base-content group-has-[[data-post-link]:active]:border-base-content group-has-[[data-post-link]:active]:bg-base-content'
              />
              <time
                datetime={toJstDateString(post.data.pubDate)}
                class='block text-[13px] text-sub tabular-nums'
              >
                {monthDay(post.data.pubDate)}
              </time>
              <div class='text-base font-medium leading-relaxed'>
                <PostLink post={post} />
              </div>
              <div class='mt-1 flex flex-wrap gap-x-3 text-[13px] text-sub [&_a]:relative'>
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
