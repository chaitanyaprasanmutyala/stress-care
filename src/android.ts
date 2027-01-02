// Only the offline Android package injects this interface.
type Android = {
  exact(): boolean;
  alerts(): boolean;
  volume(): number;
  allowAlarms(): void;
  allowNotifications(): void;
  arm(id: number, end: number, seconds: number, tone: string): boolean;
  read(id: number): string;
  cancel(id: number): void;
  clear(): void;
  printKit(): void;
  saveKit(base64: string): void;
  saveBackup(json: string): void;
  importBackup(): void;
};

export const android = (window as Window & { StressCareAndroid?: Android }).StressCareAndroid;

export function pending(id: number) {
  if (!android) return;
  try {
    const timer = JSON.parse(android.read(id));
    if (timer?.end > Date.now()) return timer as { total: number; end: number };
  } catch {
    // Missing or damaged state should never block launch.
  }
}
