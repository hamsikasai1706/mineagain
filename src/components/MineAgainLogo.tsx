import React from 'react';

interface MineAgainLogoProps {
  size?: number;
  className?: string;
}

/**
 * Distinctive MineAgain mark combining a geometric location pin with a returning arrow
 * styled in the Candy Gradient palette.
 */
export const MineAgainLogo: React.FC<MineAgainLogoProps> = ({
  size = 34,
  className = '',
}) => {
  const gradId = `mineagain-grad-${size}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={gradId} x1="6" y1="3" x2="34" y2="37" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B77BEA" />
          <stop offset="100%" stopColor="#EB65C5" />
        </linearGradient>
      </defs>
      {/* Location pin silhouette in Candy Purple-Pink Gradient */}
      <path
        d="M20 3C12.268 3 6 9.268 6 17C6 26.8 18.2 36.1 19.35 36.95C19.74 37.24 20.26 37.24 20.65 36.95C21.8 36.1 34 26.8 34 17C34 9.268 27.732 3 20 3Z"
        fill={`url(#${gradId})`}
      />
      {/* Returning circular arrow arc inside pin */}
      <path
        d="M25.6 14.5C24.55 12.42 22.4 11 19.9 11C16.36 11 13.5 13.86 13.5 17.4C13.5 20.94 16.36 23.8 19.9 23.8C22.72 23.8 25.12 21.98 25.97 19.45"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {/* Arrowhead pointing back home */}
      <path
        d="M26.8 11.4L26.2 15.6L22.1 14.7"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Soft sky-blue pin focus dot */}
      <circle cx="19.9" cy="17.4" r="2.2" fill="#A9D9F5" />
    </svg>
  );
};
