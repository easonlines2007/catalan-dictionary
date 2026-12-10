// The mask follows the strokes of the live title, including the final grave accent.
const nameStrokes = [
  "M22 28 C16 8 3 19 3 54 S15 99 23 73",
  "M27 48 Q39 29 40 56 L40 84 M39 53 Q23 58 27 76 T40 68",
  "M48 22 L47 70 Q47 92 54 78 M42 47 L54 46",
  "M55 48 Q68 27 68 58 L68 84 M67 54 Q52 55 54 75 T68 69",
  "M75 15 L75 82",
  "M82 48 Q95 29 95 56 L96 84 M94 54 Q79 55 81 76 T97 69",
  "M83 11 L91 29",
];

export function BrandSketch() {
  return (
    <svg className="brand-sketch" viewBox="0 0 39 43" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <mask id="title-ink" maskUnits="objectBoundingBox" maskContentUnits="objectBoundingBox" x="0" y="0" width="1" height="1">
          <g transform="scale(.01)" stroke="white" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round">
            {nameStrokes.map(d => <path key={d} d={d} className="name-stroke" pathLength="1" strokeDasharray="1 1" />)}
          </g>
          <rect className="finished-ink" width="1" height="1" fill="white" />
        </mask>
        <linearGradient id="pencil-edge" x2="0" y2="1">
          <stop offset=".80" stopColor="white" /><stop offset="1" stopColor="black" />
        </linearGradient>
        <mask id="book-colour" maskUnits="userSpaceOnUse" x="0" y="0" width="39" height="43">
          <rect className="pencil-shading" y="-56" width="39" height="56" fill="url(#pencil-edge)" />
        </mask>
        <pattern id="pencil-hatch" width="11" height="7" patternUnits="userSpaceOnUse" patternTransform="scale(.47)">
          <path d="m-4 5 13-7m-13 9L11-.7M-2 8l15-8m-6 7.5L15 3" stroke="#244b3e" strokeWidth="1.1" opacity=".7" />
          <path d="m0 7 11-5M2 8l12-6M-3 3l8-4" stroke="#b8c2ad" strokeWidth=".48" />
          <path d="m1 2 3.5-1M6.5 5.3l3-1.6" stroke="#e6dab9" strokeWidth=".3" />
        </pattern>
        <filter id="pencil-grain" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" seed="12" />
          <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2.4 0 0 0 -.32" />
          <feComposite in="SourceGraphic" operator="in" />
        </filter>
        <path id="book-cover" d="M5 1h24.2Q38 1 38 10v23q0 9-9 9H5q-4 0-4-4V5q0-4 4-4Z" />
      </defs>
      <g mask="url(#book-colour)" filter="url(#pencil-grain)">
        <use href="#book-cover" fill="#6b8876" />
        <use href="#book-cover" fill="url(#pencil-hatch)" />
        <path d="M4.6 2v38" stroke="#bdc5a6" strokeWidth="1.4" />
        <text x="19.5" y="29.2" fill="#f3e5c4" textAnchor="middle" fontFamily="Georgia, serif" fontSize="24" fontWeight="700">Ç</text>
      </g>
      <g strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 1">
        <path className="book-stroke" pathLength="1" d="M5 1.2Q1 1.1 1.1 5v33q.1 4 4 4l24-.2q8.8.1 8.8-8.8V10q0-8.9-8.8-8.9Z" stroke="#4d6656" strokeWidth=".8" />
        <path className="book-stroke" pathLength="1" d="m4.7 2-.3 37.5m1.9-36L6 40" stroke="#69816f" strokeWidth=".65" />
        <path className="book-stroke" pathLength="1" d="M26.1 16.8c-1.3-7.7-12.5-7.4-13.6 1.9-1.3 12.6 9.4 14.2 13.1 6.7m-6.1 4.1c-1.6 2.8 2.3 1.1 2 3.4-.2 1.4-2.2 2-4.1 1.6" stroke="#baaa85" strokeWidth=".85" />
      </g>
    </svg>
  );
}
