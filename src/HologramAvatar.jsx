import React from 'react';

const IDLE = '/hologram/idle.webm';
const SPEAKING = '/hologram/speaking.webm';
const GREETING = '/hologram/greeting.webm';

export default function HologramAvatar({ mood = 'idle', className = '' }) {
  const videoSource = mood === 'speaking' ? SPEAKING : mood === 'greeting' ? GREETING : IDLE;
  return (
    <div className={`hologram-avatar ${className}`} aria-label={`DELSA ${mood} animation`}>
      <video
        key={videoSource}
        src={videoSource}
        poster="/hologram/idle.png"
        autoPlay
        loop={mood !== 'greeting'}
        muted
        playsInline
        preload="auto"
        aria-label="DELSA half-body hologram animation"
      />
    </div>
  );
}
