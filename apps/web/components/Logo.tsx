export function Flame({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2c1 4-4 5.5-4 10a4 4 0 0 0 8 0c0-2-1-3-1.5-4-.4 1.4-1.6 1.8-2 1.6.7-1.4.4-3.4-.5-7.6z" />
      <path d="M12 22c-4 0-7-2.8-7-7 0-2 1-3.7 2-4.7 0 1.2.6 2.2 1.5 2.7C8 15.5 9 17 12 17s4-1.5 4.5-4c.9-.5 1.5-1.5 1.5-2.7 1 1 2 2.7 2 4.7 0 4.2-3 7-7 7z" opacity=".5" />
    </svg>
  )
}
