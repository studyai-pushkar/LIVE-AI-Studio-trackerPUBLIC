export function formatCurrency(
  value: number | null | undefined,
  currencySymbol = '₹',
  compact = false,
  showSign = false
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }

  const absVal = Math.abs(value);
  const sign = value < 0 ? '−' : showSign && value > 0 ? '+' : '';
  const isInr = currencySymbol === '₹';

  if (compact) {
    if (isInr) {
      if (absVal >= 1e7) {
        return `${sign}${currencySymbol}${(absVal / 1e7).toFixed(2)}Cr`;
      }
      if (absVal >= 1e5) {
        return `${sign}${currencySymbol}${(absVal / 1e5).toFixed(2)}L`;
      }
      if (absVal >= 1e3) {
        return `${sign}${currencySymbol}${(absVal / 1e3).toFixed(1)}K`;
      }
    } else {
      if (absVal >= 1e9) {
        return `${sign}${currencySymbol}${(absVal / 1e9).toFixed(2)}B`;
      }
      if (absVal >= 1e6) {
        return `${sign}${currencySymbol}${(absVal / 1e6).toFixed(2)}M`;
      }
      if (absVal >= 1e3) {
        return `${sign}${currencySymbol}${(absVal / 1e3).toFixed(1)}K`;
      }
    }
  }

  const locale = isInr ? 'en-IN' : 'en-US';
  const formatted = absVal.toLocaleString(locale, {
    minimumFractionDigits: absVal < 1000 && absVal % 1 !== 0 ? 2 : absVal < 100 ? 2 : 0,
    maximumFractionDigits: 2,
  });

  return `${sign}${currencySymbol}${formatted}`;
}

export function formatPrice(
  value: number | null | undefined,
  currencySymbol = '₹'
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'Unavailable';
  }
  const locale = currencySymbol === '₹' ? 'en-IN' : 'en-US';
  return `${currencySymbol}${value.toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatQuantity(qty: number): string {
  if (!Number.isFinite(qty)) return '0';
  const isWhole = Math.abs(qty - Math.round(qty)) < 1e-6;
  return isWhole
    ? Math.round(qty).toLocaleString('en-IN')
    : qty.toLocaleString('en-IN', { maximumFractionDigits: 4 });
}

export function formatPercent(
  value: number | null | undefined,
  showSign = true
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  const sign = value < 0 ? '−' : showSign && value > 0 ? '+' : '';
  return `${sign}${Math.abs(value).toFixed(2)}%`;
}

export function formatDateShort(isoDate: string): string {
  if (!isoDate) return '—';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatSyncTime(isoString: string | null): string {
  if (!isoString) return 'Not synced yet';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatRelativeDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number | null | undefined>>): void {
  const escapeCell = (cell: string | number | null | undefined): string => {
    if (cell === null || cell === undefined) return '';
    const str = String(cell);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
