import { faNum } from '@butane/shared/format'

const TEN = BigInt(10)
const FIVE = BigInt(5)
// Math.round(v / 10) on bigint, without going through Number.
const roundDiv10 = (v: bigint) => {
  const q = (v + FIVE) / TEN
  return (v + FIVE) % TEN !== BigInt(0) && v + FIVE < BigInt(0) ? q - BigInt(1) : q
}

// Both units are rendered; the html.toman class (set before paint) shows one, so there is no flash.
export default function Amount({ rial, className, withUnit }: { rial: number | bigint; className?: string; withUnit?: boolean }) {
  const v = typeof rial === 'bigint' ? rial : BigInt(Math.round(rial))
  return (
    <span className={`amount ${className || ''}`}>
      <span className="u-rial">{faNum(v)}{withUnit ? <span className="small"> ریال</span> : null}</span>
      <span className="u-toman">{faNum(roundDiv10(v))}{withUnit ? <span className="small"> تومان</span> : null}</span>
    </span>
  )
}
