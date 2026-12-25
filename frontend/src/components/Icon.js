import React from 'react';

// Stroke icon set from the Cryptic Figma design (24px grid, 1.8 stroke).
const PATHS = {
  discover: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="m15.5 8.5-2.2 4.8-4.8 2.2 2.2-4.8 4.8-2.2Z" />
    </>
  ),
  games: (
    <>
      <path d="M8 9h8l3 3v6a2 2 0 0 1-3.4 1.4L14 18h-4l-1.6 1.4A2 2 0 0 1 5 18v-6l3-3Z" />
      <path d="M9 13v3M7.5 14.5h3M15.5 14h.01M17 16h.01" />
    </>
  ),
  experiment: (
    <>
      <path d="M9 3v5l-5 9a2 2 0 0 0 1.8 3h12.4a2 2 0 0 0 1.8-3l-5-9V3" />
      <path d="M7 13h10M8 3h8" />
    </>
  ),
  lab: (
    <>
      <path d="M4 7h16M4 12h16M4 17h16" />
      <path d="m8 4-2 3 2 3M16 14l2 3-2 3" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m16 16 4 4" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19" />
    </>
  ),
  moon: <path d="M20 15.2A8 8 0 0 1 8.8 4 8.5 8.5 0 1 0 20 15.2Z" />,
  play: <path d="m9 7 8 5-8 5V7Z" />,
  arrow: <path d="M5 12h14M14 7l5 5-5 5" />,
  exit: <path d="M10 5H5v14h5M14 8l4 4-4 4M18 12H9" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </>
  )
};

function Icon({ name, size = 18 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PATHS[name]}
    </svg>
  );
}

export default Icon;
