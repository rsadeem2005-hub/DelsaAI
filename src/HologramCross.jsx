import React from 'react';
import HologramAvatar from './HologramAvatar.jsx';

// Four identical views rotated outward in a cross for a Pepper's Ghost pyramid.
export default function HologramCross({ mood = 'idle', className = '' }) {
  return (
    <div className={`hologram-cross ${className}`} aria-label="Four-sided hologram projection">
      {[0, 1, 2, 3].map((side) => (
        <div className={`hologram-arm arm-${side}`} key={side}>
          <HologramAvatar mood={mood} />
        </div>
      ))}
      <div className="hologram-cross-center" aria-hidden="true" />
    </div>
  );
}
