export default function Mark() {
  return (
    <svg className="brand-star" viewBox="0 0 46 46" aria-hidden="true">
      <g fill="none" stroke="currentColor">
        <circle cx="23" cy="23" r="15.5" strokeWidth=".8" />
        <path d="M9 9l28 28M37 9 9 37" strokeWidth=".65" />
      </g>
      <path
        d="m23 1 3.6 18.4L45 23l-18.4 3.6L23 45l-3.6-18.4L1 23l18.4-3.6z"
        fill="currentColor"
      />
      <path
        d="m23 9 1.3 12.7L36 23l-13 1-1 12-1-13-12-1 13-1z"
        fill="#22313d"
      />
      <circle cx="23" cy="23" r="2" fill="currentColor" />
    </svg>
  );
}
