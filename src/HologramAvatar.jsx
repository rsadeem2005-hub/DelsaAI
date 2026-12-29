import React from 'react';

const IDLE = '/hologram/idle.png';
const SPEAKING = '/hologram/speaking.webm';

export default function HologramAvatar({ mood = 'idle', className = '' }) {
  const talking = mood === 'speaking';
  return (
    <div className={`hologram-avatar ${className}`} aria-label={`DELSA ${mood} animation`}>
      {/* Both stay loaded so switching never flashes black. */}
      <img src={IDLE} alt="DELSA, a turquoise and violet holographic hijabi AI assistant" draggable="false" style={{ display: talking ? 'none' : 'block' }} />
      <video src={SPEAKING} autoPlay loop muted playsInline preload="auto" aria-hidden="true" style={{ display: talking ? 'block' : 'none' }} />
    </div>
  );
}
