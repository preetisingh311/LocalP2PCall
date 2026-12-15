import { useEffect } from 'react';
import { AppState } from 'react-native';
import type { CallSession } from '../webrtc/CallSession';

/** Pause local video in background, resume on foreground. */
export function useAppLifecycle(getSession: () => CallSession | null) {
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      getSession()?.setVideoEnabled(s === 'active');
    });
    return () => sub.remove();
  }, [getSession]);
}
