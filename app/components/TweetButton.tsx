import { IC_TWITTER } from '../consts'

export const TweetButton = ({ title, url }: { title: string; url: URL }) => (
  <a
    class='btn btn-outline gap-2'
    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url.toString())}`}
  >
    <img class='w-4 h-4' src={`/${IC_TWITTER}`} alt='' />
    <span class='text-base'>ポスト</span>
  </a>
)
