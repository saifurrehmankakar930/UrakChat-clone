interface UrakLogoProps {
  size?: number;
  className?: string;
}

export function UrakLogo({ size = 28, className = '' }: UrakLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="32"
        height="32"
        rx="9"
        className="fill-emerald-600/12 dark:fill-emerald-500/15 stroke-emerald-600/35 dark:stroke-emerald-400/35"
        strokeWidth="1.25"
      />
      <path
        d="M11 11.5V19.5C11 23.366 14.134 26.5 18 26.5C21.866 26.5 25 23.366 25 19.5V11.5"
        className="stroke-emerald-600 dark:stroke-emerald-400"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M15.2 13.5L18 10.5L20.8 13.5L18 16.5L15.2 13.5Z"
        fill="#D4AF37"
      />
    </svg>
  );
}
