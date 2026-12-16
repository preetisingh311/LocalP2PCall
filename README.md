# LocalP2PCall

An Android peer-to-peer video and audio calling app built with React Native (TypeScript) and native Android (Kotlin). Two Android devices on the same Wi-Fi network or mobile hotspot can find each other, set up a WebRTC call over a local TCP socket, and stream live video and audio. It does not use any cloud server, Firebase, or STUN/TURN server.

- APK: `https://drive.google.com/file/d/1TeixSEWYuWz1SFHrzims4_tg4PqDOmvu/view?usp=drivesdk`
- Demo video (two-device call): `https://drive.google.com/file/d/1l5Dkx4yoYkkwPLwlgila3bW50Zj18tIf/view?usp=drivesdk`

## Features

- Host and Client modes
- Host starts a local server and shows a 6-digit Room ID and IP address
- Client finds the host automatically (NSD) or connects with the host IP
- Client starts a video call, host can accept or reject it
- Two-way video and audio, with local and remote preview
- Mute, camera on/off, front/rear camera switch, end call

## Architecture Overview

```text
Host Device                                   Client Device
    |                                              |
    |-- 1. Start TCP server (port 8988)            |
    |-- 2. Generate 6-digit Room ID                |
    |-- 3. Advertise via Android NSD ------------->|-- 4. Discover host via NSD (or enter IP)
    |<----------- 5. TCP connect ------------------|
    |<----------- 6. call_request (Room ID) -------|
    |-- 7. Verify Room ID, accept call ----------->|
    |-- 8. Set up WebRTC, send "ready" ----------->|
    |<----------- 9. SDP offer --------------------|   (client sets up WebRTC, creates offer)
    |-- 10. Set remote SDP, send answer ---------->|
    |<======== 11. ICE candidates both ways =======>|
    |                                              |
    |<===== Direct WebRTC audio/video stream =====>|
```

## Key Design Decisions

- **Device discovery (`NsdModule.kt`):** Uses Android's `NsdManager`, connected to React Native as a native module. `NsdManager` fails if more than one service is resolved at the same time, so a queue (`ArrayDeque`) in Kotlin resolves them one by one. A helper (`getLocalIpAddress`) reads the phone's local IPv4 address.
- **Local signaling (`Channel.ts`):** Uses `react-native-tcp-socket` on port 8988. Each message is one JSON line ending with `\n`, so a long SDP message that arrives in pieces is still read correctly.
- **Local-only WebRTC (`CallSession.ts`):** Uses `iceServers: []`, so only local (host) ICE candidates are used. After the host accepts the call it sends a `ready` message, so the client does not send its offer before the host's peer connection exists.

## Dependencies Used

- `react-native` and `typescript` - app UI and state
- `react-native-webrtc` - camera/mic capture, camera switching, WebRTC connection
- `react-native-tcp-socket` - local TCP signaling server and client
- Android SDK (`android.net.nsd.NsdManager`, `java.net.NetworkInterface`) - device discovery and local IP

## Setup

Requirements:

- Node.js 18+, JDK 17, Android Studio with Android SDK
- Two physical Android devices on the same Wi-Fi, or one device's mobile hotspot

Install and run:

```bash
git clone https://github.com/preetisingh311/LocalP2PCall.git
cd LocalP2PCall
npm install
npx react-native run-android
```

Build the APK (works on a phone without the laptop):

```bash
cd android
./gradlew assembleRelease
```

The APK will be at `android/app/build/outputs/apk/release/app-release.apk`.

## How to Test

1. **Device A (Host):** open the app, tap *Start as Host*, then *Start Local Server*. Note the Room ID and the IP.
2. **Device B (Client):** tap *Join as Client*, tap the discovered host (or type the host IP), enter the Room ID, tap *Connect to Host*, then *Start Video Call*.
3. **Device A (Host):** tap *Accept* on the incoming call screen.

Tested on: `POCO M6 5G, Android version = 15` and `Vivo y16, Android version = 12`

## Connection and Lifecycle Handling

- **Disconnect and reconnect:** if the socket closes, or WebRTC reports `disconnected` or `failed`, the app stops the active streams and shows a *Reconnect* button on the client screen.
- **Resource cleanup:** when either side ends the call (`bye`), `CallSession.close()` stops all local tracks (camera and mic), removes listeners and closes the peer connection.
- **Background and foreground:** `useAppLifecycle.ts` watches `AppState` and turns off outgoing video while the app is in background, so Android does not kill the camera session.
- **Permissions:** `permissions.ts` asks for camera and microphone permission before a call starts. If denied, the call does not start.

## Known Limitations

- **Same local network needed:** there is no STUN/TURN server, so it only works when both devices are on the same Wi-Fi or hotspot. It will not work over mobile data or different networks.
- **Router AP isolation:** some public or office Wi-Fi networks block device discovery and direct connections on port 8988. A mobile hotspot works in that case.
- **One client at a time:** the host accepts only one connected client.

