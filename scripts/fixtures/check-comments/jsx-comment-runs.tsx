function helper() {
  // one
  // two
  // three
  // four
  return null
}

export function Runs({ ok }: { ok: boolean }) {
  return (
    <div>
      {/* one
          two
          three
          four */}
      {ok ? <span>yes</span> : null}
    </div>
  )
}
