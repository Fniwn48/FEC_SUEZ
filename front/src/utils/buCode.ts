export function generateBuCode(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) =>
      word
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .charAt(0)
        .toUpperCase(),
    )
    .join('');
}
