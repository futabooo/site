export const TweetButton = ({ title, url }: { title: string; url: URL }) => (
  <a
    class='flex items-center gap-1.5 hover:text-base-content transition-colors'
    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url.toString())}`}
  >
    <svg
      class='w-4 h-4'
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
