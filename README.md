LocalP2PCall

An Android peer-to-peer video and audio calling app built with React Native (TypeScript) and Native Android (Kotlin). It allows two Android devices on the same Wi-Fi network or mobile hotspot to discover each other, negotiate a WebRTC session over a local TCP socket, and stream live video/audio without any cloud server, Firebase, or external STUN/TURN infrastructure.

Architecture Overview

text
[Host Device (Android)]                          [Client Device (Android)]

      |                                                     |
      |-- 1. Start TCP Server (Port 8988)                   |
      |-- 2. Generate 6-digit Room ID                       |
      |-- 3. Advertise via Android NSD -------------------> |-- 4. Discover Host via NSD (or Manual IP)
      |                                                     |
      | <-------------- 5. TCP Socket Connect --------------|
      | <-------------- 6. call_request (Room ID) ----------|
      |-- 7. Verify Room ID & Accept Call ----------------> |
      |-- 8. Init WebRTC & send "ready" ------------------> |
      | <-------------- 9. SDP Offer -----------------------|-- 9. Init WebRTC & Create Offer
      |-- 10. Set Remote SDP & Send Answer ---------------> |
      | <============= 11. Exchange Local ICE =============>|
      |                                                     |
      | <======== Direct WebRTC Audio/Video Stream ========>|
Use code with caution.

Key Design Decisions

• Native Service Discovery (NsdModule.kt): Implemented using Android's NsdManager bridged to React Native. Because Android's NsdManager throws an error if multiple services are resolved simultaneously, a sequential resolution queue (ArrayDeque) was added in Kotlin along with a helper (getLocalIpAddress) to read the active LAN IPv4 address.
• Local TCP Signaling (Channel.ts): Uses react-native-tcp-socket on port 8988 with newline-delimited JSON framing (\n) to prevent TCP packet fragmentation issues when exchanging SDP offers, answers, and ICE candidates.
• Local-Only WebRTC (CallSession.ts): Configured with iceServers: so WebRTC relies strictly on local host candidates (typ host). A ready handshake event is sent by the Host after accepting the call to ensure the Client never dispatches an SDP offer before the Host's peer connection is initialized.

Dependencies Used

• react-native & typescript — Application UI and state management
• react-native-webrtc — Peer-to-peer media capture, camera switching, and WebRTC transport
• react-native-tcp-socket — Embedded local TCP signaling server and client
• Native Android SDK (android.net.nsd.NsdManager, java.net.NetworkInterface) — LAN device discovery and local IP lookup

Setup & Running Locally


Requirements

• Node.js 18+, JDK 17, and Android Studio / Android SDK
• Two physical Android devices connected to the same Wi-Fi network or one device's Mobile Hotspot

Installation

bash
git clone <repository-url>
cd LocalP2PCall
npm install
npx react-native run-android
Use code with caution.

Generating a Standalone APK

bash
cd android
./gradlew assembleDebug
Use code with caution.
The generated APK will be located at:
android/app/build/outputs/apk/debug/app-debug.apk

How to Test

1. Device A (Host): Open the app, select Start as Host, and tap Start Local Server. Note the generated Room ID and Host IP.
2. Device B (Client): Open the app, select Join as Client, tap the discovered host (or enter the Host IP manually), type the Room ID, tap Connect to Host, and tap Start Video Call.
3. Device A (Host): Tap Accept on the incoming call prompt to start the two-way video call.

Connection & Lifecycle Handling

• Disconnection & Reconnect: Socket close/error events and WebRTC iceconnectionstatechange (disconnected/failed) listeners automatically clean up active media streams and show a Reconnect button on the Client screen.
• Resource Cleanup: When either peer ends the call (bye), CallSession.close() stops all local MediaStreamTrack instances to release camera/mic hardware, detaches peer listeners, and closes the RTCPeerConnection.
• App Background/Foreground: useAppLifecycle.ts listens to AppState changes and disables the outgoing video track while backgrounded so Android OS background restrictions do not kill the camera session.
• Permissions: permissions.ts requests CAMERA and RECORD_AUDIO permissions before starting a session and handles denial gracefully.

Known Limitations

• Same Local Network Required: Without STUN/TURN servers, connections work only when both devices share the same local subnet (LAN/Hotspot). Calls across mobile data or separate NAT networks are not supported.
• Router AP Isolation: Public or office Wi-Fi networks with Client/AP Isolation enabled will block mDNS discovery and direct port 8988 TCP traffic.
• 1-to-1 Session Limit: The Host server accepts a single active client connection at a time.