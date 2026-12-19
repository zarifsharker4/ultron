import React, { useState } from 'react';

/** Round spinning bubble. Kept on purpose. */
export function Spinner({ size = 22 }: { size?: number }) {
  return <span className="spinner" style={{ width: size, height: size }} aria-hidden="true" />;
}

/** Round bubble loading button with the spinning ring. */
export function BubbleButton({
  busy,
  onClick,
  label,
  children,
  className = '',
  disabled,
  type = 'button',
}: {
  busy?: boolean;
  onClick?: () => void;
  label: string;
  children?: React.ReactNode;
  className?: string;
  disabled?: boolean;
  type?: 'button' | 'submit';
}) {
  return (
    <button type={type} className={`bubble-btn ${className}`} onClick={onClick} disabled={disabled} aria-label={label} title={label}>
      <span className={`bubble-core ${busy ? 'busy' : ''}`}>{busy ? <Spinner size={20} /> : children}</span>
    </button>
  );
}

/**
 * Avatar slot. Zarif can drop a marble image at public/avatar/marble.png,
 * or pick one in Settings. Until then a clean dark-red orb is shown.
 */
export function Avatar({ dataUrl, size = 44, spin = false }: { dataUrl?: string; size?: number; spin?: boolean }) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = dataUrl || './avatar/marble.png';
  const showImg = !imgFailed && !!src;
  return (
    <span className={`avatar ${spin ? 'spin' : ''}`} style={{ width: size, height: size }} data-slot="avatar">
      {showImg ? (
        <img src={src} alt="avatar" width={size} height={size} onError={() => setImgFailed(true)} draggable={false} />
      ) : (
        <span className="avatar-orb" aria-hidden="true" />
      )}
    </span>
  );
}
