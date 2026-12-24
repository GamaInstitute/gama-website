import { useHydrated } from '@/hooks/useHydrated'
import { isoDay } from '@/lib/formatDate'
import { isFestiveSeason } from '@/lib/season'

interface BrandMarkProps {
  className?: string
}

/**
 * The logo, festive during the festive season (src/lib/season.ts). Judged on the build date until
 * hydration, then on today's (D-22): the season starts and ends on time even without a new deploy.
 */
export function BrandMark({ className = 'w-[38px] flex-none' }: BrandMarkProps) {
  const hydrated = useHydrated()
  const festive = isFestiveSeason(hydrated ? isoDay(new Date()) : __BUILD_DATE__)
  return (
    <img
      src={`${import.meta.env.BASE_URL}${festive ? 'logo-icon-festive.png' : 'logo-icon.png'}`}
      alt=""
      aria-hidden="true"
      className={className}
      style={{ display: 'block' }}
    />
  )
}
