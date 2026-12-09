/** `decodeURIComponent` that returns the input on malformed escapes (`%E0%A4%A`). */
export function safeDecodeUri(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
