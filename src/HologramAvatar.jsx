import React from 'react';

// Uses the original supplied transparent PNG. CSS adds restrained idle/listening/thinking/speaking motion
// so damaged low-resolution WebM exports do not introduce black holes or hard matte edges.
export default function HologramAvatar({ mood = 'idle', className = '' }) {
  return (
    <div className={`hologram-avatar ${className}`} aria-label={`DELSA ${mood} avatar`}>
      <img
        src="/hologram/idle.png"
        alt="DELSA, turquoise-hijab AI assistant"
        draggable="false"
      />
    </div>
  );
}
