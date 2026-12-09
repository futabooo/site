import { PostList } from '@components/PostList'
import { TagBadge } from '@components/TagBadge'
import { createRoute } from 'honox/factory'
import Timeline, { type TimelineItem } from '../islands/Timeline'
import { allPosts, allTagCounts } from '../lib/blog'
import { toJstDateString, toJstDisplayString } from '../lib/date'

// 一覧を描く前に、動きを減らす設定でなければ 3D 表示に切り替える目印を付ける。
// island が 4 秒以内に動き出さなければ(読み込み失敗など)目印を外して一覧に戻す
const timelineInitScript = `
(function() {
  var root = document.documentElement;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  root.classList.add('timeline-3d');
  setTimeout(function() {
    if (!root.classList.contains('timeline-ready')) root.classList.remove('timeline-3d');
  }, 4000);
})();
`

export default createRoute(async (c) => {
  const items: TimelineItem[] = allPosts.map((post) => ({
    slug: post.id,
    title: post.data.title,
    description:
      post.data.description !== post.data.title
        ? post.data.description
        : undefined,
    date: toJstDisplayString(post.data.pubDate),
    year: toJstDateString(post.data.pubDate).slice(0, 4),
  }))

  return c.render(
    <>
      <script dangerouslySetInnerHTML={{ __html: timelineInitScript }} />
      <section class='home-intro text-sub'>
        <h1 class='text-base-content font-medium mb-4'>Hi, I'm futabooo!!</h1>
        <p>
          株式会社10Xで働くソフトウェアエンジニアです。仕事ではコードを書くことを中心としてチームビルディングやプロセスの効率化を行っています。休日は家族と遊んだり、コードを書いたり、フットサルをしたりしています。
        </p>
        <p class='home-hint text-[13px] text-sub mt-4'>
          スクロールか ↑↓ で奥へ進みます
        </p>
      </section>

      <div class='home-list'>
        <h2 class='text-sub font-medium mt-18 mb-4'>最近書いたもの</h2>
        <PostList posts={allPosts.slice(0, 5)} />
        <a
          href='/blog'
          class='inline-block mt-4 text-sm text-sub underline underline-offset-4 decoration-faint hover:text-base-content transition-colors'
        >
          すべての記事（{allPosts.length}）
        </a>

        <h2 class='text-sub font-medium mt-18 mb-4'>タグ</h2>
        <div class='flex flex-wrap gap-x-4 gap-y-1 text-sm text-sub'>
          {allTagCounts.map((tag) => (
            <TagBadge name={tag.name} count={tag.count} />
          ))}
        </div>
      </div>

      <Timeline items={items} />
    </>,
    {
      title: 'futabooo.com',
      description: 'Home - futabooo.com',
    }
  )
})
