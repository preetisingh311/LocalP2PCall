import {
  RTCPeerConnection,
  RTCIceCandidate,
  RTCSessionDescription,
  mediaDevices,
  MediaStream,
} from 'react-native-webrtc';
import { Channel, SignalMsg } from './Channel';

type Callbacks = {
  onLocal: (s: MediaStream) => void;
  onRemote: (s: MediaStream) => void;
  onState: (s: string) => void;
};

/**
 * One WebRTC call over an existing signaling Channel.
 * caller = Client (creates offer), answerer = Host.
 * No STUN/TURN: both devices are on the same LAN so host candidates are enough.
 */
export class CallSession {
  private pc?: RTCPeerConnection;
  private local?: MediaStream;
  private pending: any[] = [];
  private queue: Promise<void> = Promise.resolve();
  private closed = false;
  readonly init: Promise<void>;

  constructor(private ch: Channel, private caller: boolean, private cb: Callbacks) {
    ch.onMessage = (m) => {
      this.queue = this.queue.then(() => this.handle(m)).catch(() => { });
    };
    this.init = this.start();
  }

  private async start() {
    this.local = (await mediaDevices.getUserMedia({
      audio: true,
      video: { facingMode: 'user', width: 640, height: 480, frameRate: 24 },
    })) as MediaStream;
    if (this.closed) return this.releaseMedia();
    this.cb.onLocal(this.local);

    const pc = new RTCPeerConnection({ iceServers: [] });
    this.pc = pc;
    this.local.getTracks().forEach((t) => pc.addTrack(t, this.local!));

    pc.addEventListener('icecandidate', (e: any) => {
      if (e.candidate) this.ch.send({ type: 'candidate', candidate: e.candidate });
    });
    pc.addEventListener('track', (e: any) => {
      if (e.streams && e.streams[0]) this.cb.onRemote(e.streams[0]);
    });
    pc.addEventListener('connectionstatechange', () => this.cb.onState(pc.connectionState));
    pc.addEventListener('iceconnectionstatechange', () => {
      if (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed') {
        this.cb.onState(pc.iceConnectionState);
      }
    });

    // Host tells the client it is ready, so the offer is never sent too early.
    if (!this.caller) this.ch.send({ type: 'ready' });
  }

  private async handle(m: SignalMsg) {
    await this.init;
    const pc = this.pc;
    if (!pc || this.closed) return;

    switch (m.type) {
      case 'ready':
        if (this.caller) {
          const offer = await pc.createOffer({});
          await pc.setLocalDescription(offer);
          this.ch.send({ type: 'offer', sdp: pc.localDescription });
        }
        break;
      case 'offer': {
        await pc.setRemoteDescription(new RTCSessionDescription(m.sdp));
        await this.flush();
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.ch.send({ type: 'answer', sdp: pc.localDescription });
        break;
      }
      case 'answer':
        await pc.setRemoteDescription(new RTCSessionDescription(m.sdp));
        await this.flush();
        break;
      case 'candidate':
        if (pc.remoteDescription) await pc.addIceCandidate(new RTCIceCandidate(m.candidate));
        else this.pending.push(m.candidate);
        break;
      case 'bye':
        this.cb.onState('closed');
        this.close(false);
        break;
    }
  }

  private async flush() {
    for (const c of this.pending) await this.pc!.addIceCandidate(new RTCIceCandidate(c));
    this.pending = [];
  }

  /** Pause/resume camera (also used when app moves to background). */
  setVideoEnabled(on: boolean) {
    this.local?.getVideoTracks().forEach((t) => (t.enabled = on));
  }

  /** Mute or unmute local microphone. */
  setAudioEnabled(on: boolean) {
    this.local?.getAudioTracks().forEach((t) => (t.enabled = on));
  }

  /** Switch between front and rear cameras. */
  switchCamera() {
    this.local?.getVideoTracks().forEach((t: any) => {
      if (typeof t._switchCamera === 'function') {
        t._switchCamera();
      }
    });
  }

  private releaseMedia() {
    this.local?.getTracks().forEach((t) => t.stop());
    this.local = undefined;
  }

  close(sendBye = true) {
    if (this.closed) return;
    this.closed = true;
    if (sendBye) this.ch.send({ type: 'bye' });
    this.ch.onMessage = () => { };
    this.releaseMedia();
    try {
      this.pc?.close();
    } catch { }
    this.pc = undefined;
    this.ch.close();
  }
}
