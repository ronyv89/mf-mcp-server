export function formatDate(date: Date): string {
  return date.toISOString().split('T')[0];
}

export function parseDate(dateStr: string): Date {
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) {
    throw new Error(`Invalid date format: ${dateStr}`);
  }
  return date;
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function subtractDays(date: Date, days: number): Date {
  return addDays(date, -days);
}

export function diffInDays(date1: Date, date2: Date): number {
  const timeDiff = Math.abs(date1.getTime() - date2.getTime());
  return Math.ceil(timeDiff / (1000 * 3600 * 24));
}

export function isValidDateString(dateStr: string): boolean {
  try {
    parseDate(dateStr);
    return true;
  } catch {
    return false;
  }
}

export function sortByDate(records: Array<{date: string}>): Array<{date: string}> {
  return records.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

export function getDateRange(records: Array<{date: string}>): {earliest: string; latest: string} | null {
  if (records.length === 0) return null;
  
  const sorted = sortByDate([...records]);
  return {
    earliest: sorted[0].date,
    latest: sorted[sorted.length - 1].date
  };
}