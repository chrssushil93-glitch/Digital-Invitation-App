/** Read-only star rating. `value` is rounded to the nearest whole star. */
export default function Stars({ value, big = false, label }: { value: number; big?: boolean; label?: string }) {
  const n = Math.max(0, Math.min(5, Math.round(value)));
  return (
    <span className={big ? "stars big" : "stars"} role="img" aria-label={label ?? `${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"
            fill={i <= n ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      ))}
    </span>
  );
}
