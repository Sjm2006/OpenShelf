const STYLE = {
  full: 'badge-full',
  preview: 'badge-preview',
  borrow: 'badge-borrow',
  none: 'badge-none',
};

/** Honest, text-first availability tag. Never colour alone. */
export default function AvailabilityBadge({ availability, className = '' }) {
  if (!availability) return null;
  return (
    <span className={`badge ${STYLE[availability.level] || ''} ${className}`} title={availability.note || availability.label}>
      {availability.label}
    </span>
  );
}
