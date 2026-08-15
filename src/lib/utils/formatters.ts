/**
 * Masks an API key for safe UI display
 * Input: TB_live_8f3b19c2...91KD
 * Output: TB_live_••••••••••••91KD
 */
export function maskApiKey(prefix: string = "TB_live_", lastFour: string): string {
  return `${prefix}••••••••••••${lastFour}`;
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat("en-US").format(num);
}

export function getInitials(name: string): string {
  if (!name) return "TB";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
