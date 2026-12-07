function redactSensitive(input: string): string {
  return input
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED_KEY]')
    .replace(/mongodb(\+srv)?:\/\/[^\s"']+/gi, '[REDACTED_MONGODB_URI]');
}

export const logger = {
  info(message: string) {
    console.log(`[UrakChat] ${redactSensitive(message)}`);
  },
  warn(message: string) {
    console.warn(`[UrakChat] ${redactSensitive(message)}`);
  },
  error(message: string, err?: unknown) {
    const detail =
      err instanceof Error
        ? redactSensitive(err.message)
        : err
          ? redactSensitive(String(err))
          : '';
    console.error(`[UrakChat] ${redactSensitive(message)}${detail ? `: ${detail}` : ''}`);
  },
};
