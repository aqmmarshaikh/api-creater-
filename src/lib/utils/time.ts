import { formatDistanceToNow, format, isValid } from "date-fns";

export function toDate(input: string | number | Date | null | undefined): Date | null {
  if (!input) return null;
  if (input instanceof Date) return input;
  // Handle Firestore Timestamp { seconds, nanoseconds }
  if (typeof input === "object" && input !== null && "seconds" in input) {
    return new Date((input as { seconds: number }).seconds * 1000);
  }
  const parsed = new Date(input);
  return isValid(parsed) ? parsed : null;
}

export function formatRelativeTime(dateInput: string | number | Date | null | undefined): string {
  const d = toDate(dateInput);
  if (!d) return "—";
  return formatDistanceToNow(d, { addSuffix: true });
}

export function formatDateTime(dateInput: string | number | Date | null | undefined): string {
  const d = toDate(dateInput);
  if (!d) return "—";
  return format(d, "MMM dd, yyyy HH:mm:ss");
}

export function formatShortDate(dateInput: string | number | Date | null | undefined): string {
  const d = toDate(dateInput);
  if (!d) return "—";
  return format(d, "MMM dd, yyyy");
}

export function isExpired(expiresAtInput: string | number | Date | null | undefined): boolean {
  const d = toDate(expiresAtInput);
  if (!d) return false;
  return Date.now() >= d.getTime();
}

export function getRemainingTimeText(expiresAtInput: string | number | Date | null | undefined): string {
  const d = toDate(expiresAtInput);
  if (!d) return "—";
  const diffMs = d.getTime() - Date.now();
  if (diffMs <= 0) return "Expired";
  
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(diffHours / 24);
  const hours = diffHours % 24;
  
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h`;
  const minutes = Math.floor(diffMs / (1000 * 60));
  return `${Math.max(1, minutes)}m`;
}

export const formatTimeRemaining = getRemainingTimeText;
