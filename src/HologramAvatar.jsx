import React from 'react';

const IDLE = '/hologram/idle.png';
const SPEAKING = '/hologram/speaking.webm';
const GREETING = '/hologram/greeting.webm';

export default function HologramAvatar({ mood = 'idle', className = '' }) {
  const videoSource = mood === 'speaking' ? SPEAKING : mood === 'greeting' ? GREETING : null;
  return (
    <div className={`hologram-avatar ${className}`} aria-label={`DELSA ${mood} animation`}>
      {videoSource ? (
        <video key={videoSource} src={videoSource} poster="/hologram/speaking-poster.png" autoPlay loop muted playsInline preload="auto"
          aria-label="DELSA speaking animation" />
      ) : (
        <img src={IDLE} alt="DELSA, a turquoise and violet holographic hijabi AI assistant" draggable="false" />
      )}
    </div>
  );
}
