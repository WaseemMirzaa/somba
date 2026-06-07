const CODE_MAP: Record<string, { fg: string; bg: string }> = {
  PENDING_PAYMENT: { fg: 'text-warning', bg: 'bg-warning-soft' },
  PAID: { fg: 'text-info', bg: 'bg-info-soft' },
  AUTO_PROCESSING: { fg: 'text-info', bg: 'bg-info-soft' },
  AWAITING_SELLER_CONFIRMATION: { fg: 'text-warning', bg: 'bg-warning-soft' },
  READY_FOR_PICKUP: { fg: 'text-info', bg: 'bg-info-soft' },
  RIDER_ASSIGNED: { fg: 'text-info', bg: 'bg-info-soft' },
  PICKED_UP: { fg: 'text-info', bg: 'bg-info-soft' },
  AT_WAREHOUSE: { fg: 'text-info', bg: 'bg-info-soft' },
  SORTED: { fg: 'text-info', bg: 'bg-info-soft' },
  OUT_FOR_DELIVERY: { fg: 'text-accent', bg: 'bg-accent-soft' },
  DELIVERED: { fg: 'text-success', bg: 'bg-success-soft' },
  ON_HOLD: { fg: 'text-warning', bg: 'bg-warning-soft' },
  FAILED_DELIVERY: { fg: 'text-danger', bg: 'bg-danger-soft' },
  RETURN_REQUESTED: { fg: 'text-info', bg: 'bg-info-soft' },
  RETURNED: { fg: 'text-info', bg: 'bg-info-soft' },
  CANCELLED: { fg: 'text-danger', bg: 'bg-danger-soft' },
  REFUNDED: { fg: 'text-danger', bg: 'bg-danger-soft' },
  PARTIALLY_REFUNDED: { fg: 'text-danger', bg: 'bg-danger-soft' },
};

const TONE_MAP = {
  success: { fg: 'text-success', bg: 'bg-success-soft' },
  warning: { fg: 'text-warning', bg: 'bg-warning-soft' },
  danger: { fg: 'text-danger', bg: 'bg-danger-soft' },
  neutral: { fg: 'text-neutral', bg: 'bg-neutral-soft' },
  info: { fg: 'text-info', bg: 'bg-info-soft' },
} as const;

export function StatusChip({
  code,
  label,
  tone,
}: {
  code: string;
  label: string;
  tone?: keyof typeof TONE_MAP;
}) {
  const pair = tone ? TONE_MAP[tone] : (CODE_MAP[code] ?? TONE_MAP.neutral);
  return (
    <span
      className={`inline-flex h-7 items-center rounded-pill px-3 text-sm font-medium ${pair.fg} ${pair.bg}`}
    >
      {label}
    </span>
  );
}
