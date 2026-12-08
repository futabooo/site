interface Props {
  name: string
  count?: number
}

export const TagBadge = ({ name, count }: Props) => (
  <span class='whitespace-nowrap'>
    <a
      class='hover:text-base-content transition-colors'
      href={`/tag/${encodeURIComponent(name)}`}
    >
      #{name}
    </a>
    {count !== undefined && (
      <span class='ml-1 text-xs text-faint tabular-nums'>{count}</span>
    )}
  </span>
)
