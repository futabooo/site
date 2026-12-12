export const TweetButton = ({ title, url }: { title: string; url: URL }) => (
  <a
    class='flex h-11 items-center gap-2 rounded-full border border-base-300 bg-base-200 px-5 text-base-content transition hover:border-faint motion-safe:active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-base-content'
    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url.toString())}`}
  >
    <svg
      class='w-5 h-5'
      xmlns='http://www.w3.org/2000/svg'
      viewBox='0 0 24 24'
      fill='none'
      stroke='currentColor'
      stroke-width='2'
      stroke-linecap='round'
      stroke-linejoin='round'
      aria-hidden='true'
    >
      <path d='M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v14' />
    </svg>
    X でシェア
  </a>
)
