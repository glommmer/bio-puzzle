import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
export async function haptic(kind: 'light'|'medium'|'heavy' = 'light') {
  try {
    if (Capacitor.isNativePlatform()) {
      await Haptics.impact({ style: kind === 'heavy' ? ImpactStyle.Heavy : kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light });
      return;
    }
  } catch { /* fall through */ }
  navigator.vibrate?.(kind === 'heavy' ? 60 : kind === 'medium' ? 35 : 15);
}
