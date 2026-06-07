type Size = 'sm' | 'md' | 'lg';

const sizeClass: Record<Size, string> = {
  sm: 'text-lg',
  md: 'text-xl',
  lg: 'text-2xl',
};

export function Wordmark({
  size = 'md',
  onDark = false,
}: {
  size?: Size;
  onDark?: boolean;
}) {
  const sombaClass = onDark ? 'text-on-primary' : 'text-primary';
  const tekaClass = onDark ? 'text-on-primary' : 'text-ink';
  return (
    <span
      className={`font-display font-extrabold tracking-[-0.02em] ${sizeClass[size]}`}
    >
      <span className={sombaClass}>Somba</span>
      <span className="text-accent">&</span>
      <span className={tekaClass}>Teka</span>
    </span>
  );
}
