const star = "m12 3 2.8 5.7 6.3.9-4.55 4.45 1.07 6.28L12 17.36l-5.62 2.97 1.07-6.28L2.9 9.6l6.3-.9Z";

const icons = {
  search: <><circle cx="10.5" cy="10.5" r="6.6" /><path d="m15.4 15.4 4.9 4.9" /></>,
  speaker: <><path d="M4.6 9h3.1l5.2-4.1v14.2L7.7 15H4.6a.9.9 0 0 1-.9-.9V9.9a.9.9 0 0 1 .9-.9Z" /><path d="M16.2 8.6a5.2 5.2 0 0 1 0 6.8m2.5-9.4a8.8 8.8 0 0 1 0 12" /></>,
  star: <path d={star} />,
  saved: <path d={star} fill="currentColor" />,
  arrow: <path d="M4.5 12h14m-5.7-6 6 6-6 6" />,
  chevron: <path d="m9 6 6 6-6 6" />,
  check: <path d="m5 12 4.6 4.6L19 7.2" />,
  download: <><path d="M12 3.5v11m-4.5-4.4 4.5 4.5 4.5-4.5M4.5 16v2.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V16" /></>,
  loading: <path d="M20 12a8 8 0 1 1-8-8" />,
};

/** CSS selects the mobile drawing or the original desktop glyph before first paint. */
export function DictionaryIcon({ name, fallback }: { name: keyof typeof icons; fallback: string }) {
  return (
    <>
      <span className="desktop-glyph" aria-hidden="true">{fallback}</span>
      <svg className="mobile-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        {icons[name]}
      </svg>
    </>
  );
}
