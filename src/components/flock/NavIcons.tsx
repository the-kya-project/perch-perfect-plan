import type { ReactNode } from "react";

// The Community's tab icons (Brittany's own drawings, Jan 2027), for the
// bottom bar and the side column only; the side menu and desktop sidebar keep
// their small icons. Each is her SVG unchanged: the selected and unselected
// files share the same lines, and selected adds a fill. The outline is
// `currentColor`, so it always matches the tab's label.

/** The green fill in the selected files. */
export const NAV_ICON_GREEN = "#CDE9A4";
/** The fill in the side column, where the selected tab's own light green
 *  background (RAIL_TAB_ON_STYLE) would hide the green. */
export const NAV_ICON_ON_GREEN = "#ffffff";

export type NavIconProps = {
  selected: boolean;
  /** The selected icon's fill. */
  fill?: string;
  className?: string;
};

function NavIcon({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.55}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  );
}

export function FeedIcon({ selected, fill = NAV_ICON_GREEN, className }: NavIconProps) {
  return (
    <NavIcon className={className}>
      <rect x="6" y="3" width="36" height="42" rx="5" fill={selected ? fill : "none"} />
      <path d="M18 7.5h12" />
      <rect x="11" y="12" width="8" height="7.5" rx="1.4" />
      <rect x="11" y="23" width="8" height="7.5" rx="1.4" />
      <rect x="11" y="34" width="8" height="7.5" rx="1.4" />
      <path d="M23 14h14M23 18h9M23 25h14M23 29h9M23 36h14M23 40h9" />
    </NavIcon>
  );
}

export function JourneysIcon({ selected, fill = NAV_ICON_GREEN, className }: NavIconProps) {
  return (
    <NavIcon className={className}>
      {selected && <path fill={fill} stroke="none" d="M22 20c-9 4.500-10 8-1.500 12S19 42 9 45.500h24c7.500-6.500 5.500-11.500-1.500-15S24 24.500 27.500 20z" />}
      <path fill={selected ? fill : "none"} d="M15 20a9 9 0 0 1 18 0" />
      <path d="M24 6.500V2.800M12 10.800 9.300 8.100M36 10.800l2.700-2.700" />
      <path d="M3 20h42" />
      <path d="M22 20c-9 4.500-10 8-1.500 12S19 42 9 45.500M27.500 20C24 24.500 24.500 27 31.500 30.500s9 8.500 1.500 15" />
    </NavIcon>
  );
}

export function LibraryIcon({ selected, fill = NAV_ICON_GREEN, className }: NavIconProps) {
  const book = selected ? fill : "none";
  return (
    <NavIcon className={className}>
      <g transform="translate(0.4 2) scale(.91)">
        <rect x="3" y="9" width="9" height="34" rx="1" fill={book} />
        <rect x="12" y="5" width="10" height="38" rx="1.3" fill={book} />
        <rect x="22" y="9" width="10" height="34" rx="1.2" fill={book} />
        <g transform="rotate(-17 32 11)">
          <rect x="32" y="8" width="9" height="35" rx="1.3" fill={book} />
          <path d="M32 14h9M32 36h9" />
        </g>
        <path d="M3 14h9M3 37h9M12 11h10M12 38h10M25 16h4M25 20h4" />
        <rect x="15" y="18" width="4" height="12" rx=".6" />
      </g>
    </NavIcon>
  );
}

/** My birds. Tapping it leaves for the care app, so it's never the lit tab
 *  today; the selected drawing is here for completeness. */
export function BirdsIcon({ selected, fill = NAV_ICON_GREEN, className }: NavIconProps) {
  return (
    <NavIcon className={className}>
      <path fill={selected ? fill : "none"} d="M5 42 14.5 31C15 25 18 20 21 14 24 7 27 4 33 4c4.5 0 7 2 8.5 5l5 1.3-5.7 2.7c-1.4 1.8-2.1 4-1.4 7.2 1.5 8.5-3 15.2-10.2 17.1-5.8 1.5-9.5.5-12.6-.1L10.1 42Z" />
      <path d="M14.5 31c7-2 15.5-9.3 16.4-15" />
      <path d="M24 38v5h3M32 37v6h3" />
      <circle cx="34.7" cy="10.2" r="1.05" fill="currentColor" stroke="none" />
    </NavIcon>
  );
}
