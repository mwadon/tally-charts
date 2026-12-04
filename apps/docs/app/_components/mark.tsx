/** The mark next to the wordmark: three overlapping peaks in the loss, accent and gain tones. */
export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 32 22" aria-hidden="true" focusable="false">
      <path className="art-loss" fillOpacity="0.85" d="M0 22L9 7l9 15z" />
      <path className="art-accent" fillOpacity="0.9" d="M7 22L15 0l8 22z" />
      <path className="art-gain" fillOpacity="0.85" d="M16 22l7-11 9 11z" />
    </svg>
  )
}
