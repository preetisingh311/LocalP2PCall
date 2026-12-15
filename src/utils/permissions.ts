import { PermissionsAndroid, Platform } from 'react-native';

export async function ensurePermissions(): Promise<boolean> {
  const required = [
    PermissionsAndroid.PERMISSIONS.CAMERA,
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
  ];
  const res = await PermissionsAndroid.requestMultiple(required);
  const ok = required.every((p) => res[p] === PermissionsAndroid.RESULTS.GRANTED);

  // Android 13+: nearby devices permission (not blocking if denied)
  if (Platform.Version >= 33) {
    try {
      await PermissionsAndroid.request('android.permission.NEARBY_WIFI_DEVICES' as any);
    } catch {}
  }
  return ok;
}
