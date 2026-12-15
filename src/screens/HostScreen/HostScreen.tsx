import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { MediaStream } from 'react-native-webrtc';
import { Nsd } from '../../native/Nsd';
import { CallSession } from '../../webrtc/CallSession';
import CallView from '../CallView/CallView';
import { Channel, PORT, startHostServer } from '../../webrtc/Channel';

interface HostScreenProps {
    onBack?: () => void;
    back?: () => void;
}

export const HostScreen: React.FC<HostScreenProps> = ({ onBack, back }) => {
    const [serverRunning, setServerRunning] = useState(false);
    const [roomId, setRoomId] = useState('');
    const [hostIp, setHostIp] = useState('Fetching IP...');
    const [incomingCall, setIncomingCall] = useState(false);
    const [connectionStatus, setConnectionStatus] = useState('Idle');
    const [inCall, setInCall] = useState(false);
    const [localStream, setLocalStream] = useState<MediaStream | null>(null);
    const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);

    const serverRef = useRef<any>(null);
    const channelRef = useRef<Channel | null>(null);
    const sessionRef = useRef<CallSession | null>(null);
    const roomIdRef = useRef('');

    useEffect(() => {
        fetchLocalIp();
        return () => {
            cleanupAll();
        };
    }, []);

    const fetchLocalIp = async () => {
        try {
            const ip = await Nsd.getLocalIpAddress();
            setHostIp(ip);
        } catch {
            setHostIp('Unable to fetch IP');
        }
    };

    const cleanupAll = () => {
        sessionRef.current?.close();
        sessionRef.current = null;
        channelRef.current?.close();
        channelRef.current = null;
        try {
            serverRef.current?.close();
        } catch { }
        serverRef.current = null;
        Nsd.unregister();
        setLocalStream(null);
        setRemoteStream(null);
        setInCall(false);
        setIncomingCall(false);
    };

    const handleStartServer = async () => {
        await fetchLocalIp();
        const generatedRoomId = Math.floor(100000 + Math.random() * 900000).toString();
        setRoomId(generatedRoomId);
        roomIdRef.current = generatedRoomId;

        serverRef.current = startHostServer((ch: Channel) => {
            channelRef.current = ch;
            setConnectionStatus('Client Connected');

            ch.onMessage = (msg:any) => {
                if (msg.type === 'call_request') {
                    if (msg.roomId && msg.roomId !== roomIdRef.current) {
                        ch.send({ type: 'call_rejected' });
                        Alert.alert('Invalid Room ID', 'Client tried joining with wrong Room ID.');
                        return;
                    }
                    setIncomingCall(true);
                    setConnectionStatus('Incoming Video Call...');
                }
            };

            ch.onClose = () => {
                setConnectionStatus('Client Disconnected - Waiting...');
                setIncomingCall(false);
                endCallOnly();
            };
        });

        await Nsd.register(`LocalCall_${generatedRoomId}`, PORT);
        setServerRunning(true);
        setConnectionStatus('Waiting for Client...');
    };

    const handleStopServer = () => {
        cleanupAll();
        setServerRunning(false);
        setRoomId('');
        setConnectionStatus('Server Stopped');
    };

    const handleAcceptCall = () => {
        const ch = channelRef.current;
        if (!ch) return;
        setIncomingCall(false);
        setInCall(true);
        setConnectionStatus('In Call');

        const session = new CallSession(ch, false, {
            onLocal: (s) => setLocalStream(s),
            onRemote: (s) => setRemoteStream(s),
            onState: (state) => {
                if (state === 'closed' || state === 'disconnected' || state === 'failed') {
                    endCallOnly();
                    setConnectionStatus('Call Ended - Waiting for Client...');
                }
            },
        });
        sessionRef.current = session;
        ch.send({ type: 'call_accepted' });
    };

    const handleRejectCall = () => {
        channelRef.current?.send({ type: 'call_rejected' });
        setIncomingCall(false);
        setConnectionStatus('Call Rejected - Waiting...');
    };

    const endCallOnly = () => {
        sessionRef.current?.close();
        sessionRef.current = null;
        setLocalStream(null);
        setRemoteStream(null);
        setInCall(false);
    };

    const handleBackPress = () => {
        handleStopServer();
        if (onBack) onBack();
        else if (back) back();
    };

    if (inCall) {
        return (
            <CallView
                localStream={localStream}
                remoteStream={remoteStream}
                session={sessionRef.current}
                onEndCall={() => {
                    endCallOnly();
                    setConnectionStatus('Call Ended - Waiting...');
                }}
            />
        );
    }

    return (
        <View style={styles.container}>
            <TouchableOpacity style={styles.backBtn} onPress={handleBackPress}>
                <Text style={styles.backText}>← Back to Home</Text>
            </TouchableOpacity>

            <Text style={styles.statusText}>Status: {connectionStatus}</Text>

            {serverRunning && (
                <View style={styles.infoCard}>
                    <Text style={styles.roomText}>Room ID: {roomId}</Text>
                    <Text style={styles.ipText}>Host IP: {hostIp} | Port: {PORT}</Text>
                </View>
            )}

            {!serverRunning ? (
                <TouchableOpacity style={styles.primaryBtn} onPress={handleStartServer}>
                    <Text style={styles.btnText}>Start Local Server</Text>
                </TouchableOpacity>
            ) : (
                <TouchableOpacity style={styles.dangerBtn} onPress={handleStopServer}>
                    <Text style={styles.btnText}>Stop Server</Text>
                </TouchableOpacity>
            )}

            {incomingCall && (
                <View style={styles.incomingBox}>
                    <Text style={styles.incomingTitle}>Incoming Video Call...</Text>
                    <View style={styles.row}>
                        <TouchableOpacity style={styles.acceptBtn} onPress={handleAcceptCall}>
                            <Text style={styles.btnText}>Accept</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.dangerBtn} onPress={handleRejectCall}>
                            <Text style={styles.btnText}>Reject</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, padding: 20, backgroundColor: '#fff' },
    backBtn: {
        alignSelf: 'flex-start',
        paddingVertical: 8,
        paddingHorizontal: 12,
        backgroundColor: '#f0f0f5',
        borderRadius: 8,
        marginBottom: 16,
    },
    backText: { fontSize: 15, color: '#007AFF', fontWeight: '600' },
    statusText: { fontSize: 16, fontWeight: '600', marginBottom: 12 },
    infoCard: { padding: 14, backgroundColor: '#f2f4f7', borderRadius: 8, marginBottom: 16 },
    roomText: { fontSize: 18, fontWeight: 'bold', color: '#111' },
    ipText: { fontSize: 14, color: '#555', marginTop: 4 },
    primaryBtn: { backgroundColor: '#007AFF', padding: 14, borderRadius: 8, alignItems: 'center' },
    dangerBtn: { backgroundColor: '#FF3B30', padding: 14, borderRadius: 8, alignItems: 'center', marginHorizontal: 4 },
    acceptBtn: { backgroundColor: '#34C759', padding: 14, borderRadius: 8, alignItems: 'center', flex: 1, marginHorizontal: 4 },
    btnText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
    incomingBox: { marginTop: 24, padding: 16, backgroundColor: '#FFF8E7', borderRadius: 10, borderWidth: 1, borderColor: '#FFD60A' },
    incomingTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 12, textAlign: 'center' },
    row: { flexDirection: 'row', justifyContent: 'space-between' },
});

export default HostScreen;
