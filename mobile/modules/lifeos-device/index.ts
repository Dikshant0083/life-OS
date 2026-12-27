import { requireOptionalNativeModule } from 'expo';

export interface LimitApp {
  packageName: string;
  name: string;
  /** null means no limit */
  minutes: number | null;
  usedSeconds: number;
}

export interface Sms {
  from: string;
  text: string;
  /** Milliseconds since 1970 */
  date: number;
}

interface DeviceModule {
  getString(key: string): string | null;
  setString(key: string, value: string | null): void;
  /** The words the user said, or null when they cancelled */
  listen(prompt: string): Promise<string | null>;
  readSms(after: number): Promise<Sms[]>;
  isLimiterOn(): boolean;
  getApps(): Promise<LimitApp[]>;
  setLimit(packageName: string, minutes: number | null): void;
  /** JSON of { date, title, lines, footer }, or null to clear it */
  setWidget(json: string | null): void;
}

/** null in Expo Go, on iOS and on the web: these features need the installed Android app. */
export const device = requireOptionalNativeModule<DeviceModule>('LifeOsDevice');
