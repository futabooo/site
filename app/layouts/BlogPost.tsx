import { FormattedDate } from '@components/FormattedDate'
import { TagBadge } from '@components/TagBadge'
import { TweetButton } from '@components/TweetButton'
import FavoriteButton from '../islands/FavoriteButton'
import type { BlogPostMetaData } from '../lib/blog'

type Neighbor = { id: string; title: string }

interface Props {
  blogData: BlogPostMetaData
  ogImage: string
  url: URL
  slug: string
  html: string
  // 一覧で一つ古い記事と一つ新しい記事
  older?: Neighbor
  newer?: Neighbor
}

// 日本語は 1 分で 500 字ほど読める想定
const readingMinutes = (html: string) =>
  Math.max(
    1,
    Math.round(html.replace(/<[^>]+>/g, '').replace(/\s/g, '').length / 500)
  )

export const BlogPost = ({
  blogData,
  ogImage,
  url,
  slug,
  html,
  older,
  newer,
}: Props) => (
  <>
    <div
      id='progress'
      class='fixed left-0 top-0 h-0.5 w-full bg-base-content origin-left scale-x-0 z-50'
      aria-hidden='true'
    />
    <script dangerouslySetInnerHTML={{ __html: progressScript }} />

    <a
      href='/blog'
      class='text-sm text-sub hover:text-base-content transition-colors'
    >
      Blog
    </a>
    <article
      data-pagefind-body
      data-pagefind-meta={`image:${blogData.eyeCatchImg ?? ogImage}`}
    >
      <h1 class='text-[22px] font-semibold leading-[1.55] tracking-[.01em] text-pretty mt-3 mb-2'>
        {blogData.title}
      </h1>
      {/* 日付・分量・タグは検索結果の抜粋に混ざらないよう索引から外す */}
      <div
        class='flex flex-wrap gap-x-3.5 text-sm text-faint'
        data-pagefind-ignore
      >
        <FormattedDate date={blogData.pubDate} />
        {blogData.updatedDate && (
          <span>
            更新 <FormattedDate date={blogData.updatedDate} />
          </span>
        )}
        <span>{readingMinutes(html)} 分</span>
        <span class='flex flex-wrap gap-x-3 text-sub'>
          {blogData.tags.map((tag) => (
            <TagBadge name={tag} />
          ))}
        </span>
      </div>

      {blogData.eyeCatchImg && (
        <img
          width={768}
          height={300}
          src={blogData.eyeCatchImg}
          alt={blogData.eyeCatchAlt ?? ''}
          class='mt-10 w-full rounded-lg border border-line'
        />
      )}

      <div
        class='prose max-w-none mt-12'
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </article>

    <div class='mt-16 pt-8 border-t border-line'>
      <p class='text-sm text-sub'>よかったらいいねかシェアをお願いします</p>
      <div class='flex flex-wrap items-center gap-3 mt-4 text-[15px]'>
        <FavoriteButton slug={slug} />
        <TweetButton title={blogData.title} url={url} />
      </div>
    </div>

    {(older || newer) && (
      <nav class='grid grid-cols-2 gap-6 mt-10 text-sm' aria-label='前後の記事'>
        {older ? (
          <a href={`/blog/${older.id}`} class='group'>
            <small class='block text-[13px] text-faint'>前の記事</small>
            <span class='group-hover:underline underline-offset-4 decoration-faint'>
              {older.title}
            </span>
          </a>
        ) : (
          <span />
        )}
        {newer && (
          <a href={`/blog/${newer.id}`} class='group text-right'>
            <small class='block text-[13px] text-faint'>次の記事</small>
            <span class='group-hover:underline underline-offset-4 decoration-faint'>
              {newer.title}
            </span>
          </a>
        )}
      </nav>
    )}
  </>
)

// 読んだ割合を上端の細い線で示す。直前の #progress を直接触るので読み込み待ちは不要
const progressScript = `
(function() {
  var bar = document.getElementById('progress');
  if (!bar) return;
  var update = function() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = 'scaleX(' + (max > 0 ? window.scrollY / max : 0) + ')';
  };
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
})();
`
