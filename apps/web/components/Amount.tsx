import { faNum, rialToToman } from '@butane/shared/format'

// Values are stored in rial; the UI shows toman only.
export default function Amount({ rial, className, withUnit }: { rial: number | bigint; className?: string; withUnit?: boolean }) {
  return (
    <span className={`amount ${className || ''}`}>
      {faNum(rialToToman(rial))}
      {withUnit ? <span className="small"> تومان</span> : null}
    </span>
  )
}
