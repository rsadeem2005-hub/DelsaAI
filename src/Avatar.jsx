import HologramAvatar from './HologramAvatar.jsx';

export default function Avatar({ mood = 'idle' }) {
  return <HologramAvatar mood={mood} />;
}
