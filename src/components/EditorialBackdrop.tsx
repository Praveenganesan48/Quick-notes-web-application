import React, { useState } from 'react';

const WORKSPACE_BACKDROP_SRC =
  '/src/assets/images/full_workspace_backdrop_1796322509543.jpg';

/**
 * Full-screen editorial workspace background spanning the entire main dashboard area
 * (from top header to bottom of page) using background-size: cover and no tiling.
 * Includes a subtle warm linen scrim so all cards and typography stay crisp and readable.
 */
export const EditorialBackdrop: React.FC = () => {
  const [imgHidden, setImgHidden] = useState(false);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden z-0 select-none"
    >
      {/* Hidden image probe for graceful fallback if asset fails to load */}
      {!imgHidden && (
        <img
          src={WORKSPACE_BACKDROP_SRC}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgHidden(true)}
          className="hidden"
        />
      )}

      <div className="sticky top-0 h-screen w-full overflow-hidden">
        {/* Full-bleed responsive cover artwork across left, center, and right */}
        {!imgHidden && (
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: `url("${WORKSPACE_BACKDROP_SRC}")`,
              backgroundSize: 'cover',
              backgroundPosition: 'center center',
              backgroundRepeat: 'no-repeat',
            }}
          />
        )}

        {/* Balanced warm linen contrast overlay keeping cards and text effortlessly legible */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(242, 235, 221, 0.56) 0%, rgba(242, 235, 221, 0.34) 45%, rgba(242, 235, 221, 0.44) 100%)',
          }}
        />
      </div>
    </div>
  );
};
