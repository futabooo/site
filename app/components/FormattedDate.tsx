import { toJstDateString, toJstDisplayString } from '../lib/date'

interface Props {
  date: Date
}

export const FormattedDate = ({ date }: Props) => (
  <time datetime={toJstDateString(date)}>{toJstDisplayString(date)}</time>
)
