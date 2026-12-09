import { SKILL_LEVEL_MAX, type SkillLevelValue } from '../../lib/resume'

export const SkillLevel = ({ level }: { level: SkillLevelValue }) => (
  <span
    class='flex gap-1'
    role='img'
    aria-label={`${SKILL_LEVEL_MAX}段階中${level}`}
  >
    {[...Array(SKILL_LEVEL_MAX)].map((_, i) => (
      <span
        class={`block w-2.5 h-2.5 rounded-full ${
          i < level ? 'bg-base-content' : 'bg-base-300'
        }`}
      />
    ))}
  </span>
)
