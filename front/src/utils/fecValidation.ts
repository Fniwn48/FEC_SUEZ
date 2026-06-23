export function isValidSiren(siren: string): boolean {
  return /^\d{9}$/.test(siren);
}
