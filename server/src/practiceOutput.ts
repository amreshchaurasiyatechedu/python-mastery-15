export function normalizePracticeOutput(value: string) {
  return value.replace(/\r\n/g, "\n").replace(/(?:\r?\n)+$/, "");
}
