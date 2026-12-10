/** Red ring that empties over `seconds`. Remount (new key) to restart it. */
export default function TimerRing({ seconds }: { seconds: number }) {
  return (
    <svg className="timer-ring" viewBox="0 0 52 52" aria-hidden="true">
      <circle className="timer-track" cx="26" cy="26" r="23" />
      <circle className="timer-left" cx="26" cy="26" r="23" pathLength={100} style={{ animationDuration: `${seconds}s` }} />
    </svg>
  )
}
