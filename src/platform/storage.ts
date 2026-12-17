import { Preferences } from '@capacitor/preferences';
import { Capacitor } from '@capacitor/core';
export interface StorageAdapter {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}
export const storage: StorageAdapter = {
  async get(key) {
    if (Capacitor.isNativePlatform()) return (await Preferences.get({ key })).value;
    return localStorage.getItem(key);
  },
  async set(key, value) {
    if (Capacitor.isNativePlatform()) await Preferences.set({ key, value });
    else localStorage.setItem(key, value);
  },
  async remove(key) {
    if (Capacitor.isNativePlatform()) await Preferences.remove({ key });
    else localStorage.removeItem(key);
  }
};
