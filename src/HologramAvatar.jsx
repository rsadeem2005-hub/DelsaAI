import React from 'react';

const ANIMATIONS = {
  idle: '/hologram/idle.webm',
  greeting: '/hologram/greeting.webm',
  speaking: '/hologram/speaking.webm',
};

export default function HologramAvatar({ mood = 'idle', className = '' }) {
  const source = mood === 'greeting'
    ? ANIMATIONS.greeting
    : mood === 'speaking'
      ? ANIMATIONS.speaking
      : ANIMATIONS.idle;

  return (
    <div className={`hologram-avatar ${className}`} aria-label={`DELSA ${mood} animation`}>
      <video
        key={source}
        src={source}
        poster="/hologram/idle-poster.png"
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
