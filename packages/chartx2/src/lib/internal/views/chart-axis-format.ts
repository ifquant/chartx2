const DEFAULT_PRICE_FORMATTER_2 = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const DEFAULT_PRICE_FORMATTER_3 = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 3,
});

const DEFAULT_TIME_FORMATTER = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export function formatPriceAxisLabel(
  value: number,
  formatter: ((value: number) => string) | null = null,
): string {
  if (formatter !== null) {
    return formatter(value);
  }
  return (Math.abs(value) >= 1000 ? DEFAULT_PRICE_FORMATTER_2 : DEFAULT_PRICE_FORMATTER_3).format(value);
}

export function formatVolumeAxisLabel(value: number): string {
  const absolute = Math.abs(value);
  if (absolute >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(1)}B`;
  }
  if (absolute >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}M`;
  }
  if (absolute >= 1_000) {
    return `${(value / 1_000).toFixed(1)}K`;
  }
  return value.toFixed(0);
}

export function formatTimeAxisLabel(
  value: number,
  formatter: ((time: number) => string) | null = null,
): string {
  if (formatter !== null) {
    return formatter(value);
  }
  const absolute = Math.abs(value);
  if (absolute < 1_000_000_000) {
    return `T ${value}`;
  }
  const timestampMs = absolute < 100_000_000_000 ? value * 1000 : value;

  return DEFAULT_TIME_FORMATTER.format(timestampMs);
}
