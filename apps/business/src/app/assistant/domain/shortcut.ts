/**
 * Ctrl+I, or Cmd+I on a Mac, goes to the assistant from anywhere in the organization. Ctrl+K is the
 * page search's (MainToolbar).
 */
export const isAssistantShortcut = (event: KeyboardEvent): boolean =>
  event.key.toLowerCase() === 'i' && (event.metaKey || event.ctrlKey) && !event.altKey;
