import type { BlogPost } from '../lib/blog'
import { toJstDateString } from '../lib/date'
import { groupByYear, monthDay } from './PostList'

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
          {yearPosts.map(({ id, data }) => (
            <li>
              {/* iOS では :active が効かないことがあるので、タップ時の色も合わせて指定する */}
              <a
                href={`/blog/${id}`}
                class='group relative -mr-3 block py-0.5 pl-3 [-webkit-tap-highlight-color:color-mix(in_srgb,var(--base-content)_8%,transparent)]'
              >
                <span
                  aria-hidden='true'
                  class='absolute -left-[5px] top-[21px] size-[9px] rounded-full border border-faint bg-base-100 transition-colors group-hover:border-base-content group-hover:bg-base-content group-active:border-base-content group-active:bg-base-content'
                />
                <span class='flex items-center gap-4 rounded-lg px-3 py-3 transition-colors group-hover:bg-base-200 group-active:bg-base-300 group-active:duration-0'>
                  <span class='min-w-0 flex-1'>
                    <time
                      datetime={toJstDateString(data.pubDate)}
                      class='block text-[13px] text-sub tabular-nums'
                    >
                      {monthDay(data.pubDate)}
                    </time>
                    <span class='block text-base font-medium leading-relaxed'>
                      {data.title}
                    </span>
                    {data.description !== data.title && (
                      <span class='mt-1 line-clamp-2 text-sm leading-relaxed text-sub'>
                        {data.description}
                      </span>
                    )}
                  </span>
                  <svg
                    viewBox='0 0 24 24'
                    aria-hidden='true'
                    class='size-5 shrink-0 fill-none stroke-current stroke-[1.75] text-sub transition group-hover:translate-x-0.5 group-hover:text-base-content group-active:text-base-content'
                  >
                    <path
                      d='M9 6l6 6-6 6'
                      stroke-linecap='round'
                      stroke-linejoin='round'
                    />
                  </svg>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    ))}
  </div>
)
