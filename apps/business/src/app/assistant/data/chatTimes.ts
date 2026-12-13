/**
 * Core sends and takes a chat's times as ISO 8601; the store keeps epoch ms, as it did in the browser.
 */

/** A chat as Core lists it, with its times in epoch ms. A time that doesn't parse is left out, so
 * `readChatMeta` drops that chat. */
export function chatFromCore<T extends { createdAt: string; updatedAt: string }>(chat: T) {
  return { ...chat, createdAt: epochMs(chat.createdAt), updatedAt: epochMs(chat.updatedAt) };
}

export function isoTime(ms: number): string {
  return new Date(ms).toISOString();
}

function epochMs(iso: string): number | undefined {
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? undefined : ms;
}
