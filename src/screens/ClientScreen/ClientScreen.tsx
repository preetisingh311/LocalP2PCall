import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet, Alert } from 'react-native';
import { MediaStream } from 'react-native-webrtc';
import { Nsd, Peer } from '../../native/Nsd';
import { CallSession } from '../../webrtc/CallSession';
import CallView from '../CallView/CallView';
import { Channel, connectToHost, PORT } from '../../webrtc/Channel';

interface ClientScreenProps {
  onBack?: () => void;
  back?: () => void;
}

export const ClientScreen: React.FC<ClientScreenProps> = ({ onBack, back }) => {
  const [ipAddress, setIpAddress] = useState('');
  const [roomId, setRoomId] = useState('');
  const [discoveredHosts, setDiscoveredHosts] = useState<Peer[]>([]);
  const [status, setStatus] = useState<'DISCONNECTED' | 'CONNECTED' | 'RINGING' | 'FAILED'>('DISCONNECTED');
  const [inCall, setInCall] = useState(false);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);

  const channelRef = useRef<Channel | null>(null);
  const sessionRef = useRef<CallSession | null>(null);

  useEffect(() => {
    Nsd.startDiscovery();
    const foundSub = Nsd.onFound((service: Peer) => {
      setDiscoveredHosts((prev) => {
        if (prev.some((item) => item.host === service.host)) return prev;
        return [...prev, service];
      });
    });
    const lostSub = Nsd.onLost((service: { name: string }) => {
      setDiscoveredHosts((prev) => prev.filter((item) => item.name !== service.name));
    });

    return () => {
      foundSub.remove();
      lostSub.remove();
      Nsd.stopDiscovery();
      cleanupAll();
    };
  }, []);

  const cleanupAll = () => {
    sessionRef.current?.close();
    sessionRef.current = null;
    channelRef.current?.close();
    channelRef.current = null;
    setLocalStream(null);
    setRemoteStream(null);
    setInCall(false);
  };

  const handleConnect = async (targetIp: string, port = PORT) => {
    if (!targetIp.trim()) {
      Alert.alert('Missing IP', 'Please enter or select a Host IP address.');
      return;
    }
    try {
      channelRef.current?.close();
      setIpAddress(targetIp);
      const ch = await connectToHost(targetIp.trim(), port);
      channelRef.current = ch;
      setStatus('CONNECTED');

      ch.onMessage = (msg:any) => {
        if (msg.type === 'call_accepted') {
          setInCall(true);
          const session = new CallSession(ch, true, {
            onLocal: (s) => setLocalStream(s),
            onRemote: (s) => setRemoteStream(s),
            onState: (state) => {
              if (state === 'closed' || state === 'disconnected' || state === 'failed') {
                endCallOnly();
                setStatus('DISCONNECTED');
              }
            },
          });
          sessionRef.current = session;
        } else if (msg.type === 'call_rejected') {
          setStatus('CONNECTED');
          Alert.alert('Call Rejected', 'Host declined the call or Room ID was incorrect.');
        }
      };

      ch.onClose = () => {
        endCallOnly();
        setStatus('FAILED');
      };
    } catch {
      setStatus('FAILED');
      Alert.alert('Connection Failed', 'Unable to connect to Host. Check Wi-Fi/Hotspot.');
    }
  };

  const handleStartVideoCall = () => {
    if (!channelRef.current) return;
    setStatus('RINGING');
    channelRef.current.send({ type: 'call_request', roomId: roomId.trim() });
  };

  const endCallOnly = () => {
    sessionRef.current?.close();
    sessionRef.current = null;
    setLocalStream(null);
    setRemoteStream(null);
    setInCall(false);
    setStatus('CONNECTED');
  };

  const handleBackPress = () => {
    cleanupAll();
    if (onBack) onBack();
    else if (back) back();
  };

  if (inCall) {
    return (
      <CallView
        localStream={localStream}
        remoteStream={remoteStream}
        session={sessionRef.current}
        onEndCall={endCallOnly}
      />
    );
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.backBtn} onPress={handleBackPress}>
        <Text style={styles.backText}>← Back to Home</Text>
      </TouchableOpacity>

      <Text style={styles.statusText}>Connection Status: {status}</Text>

      <Text style={styles.sectionTitle}>Discovered Hosts (NSD):</Text>
      <FlatList
        data={discoveredHosts}
        keyExtractor={(item) => item.host}
        style={styles.list}
        ListEmptyComponent={<Text style={styles.emptyText}>Searching for nearby Hosts...</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.hostItem} onPress={() => handleConnect(item.host, item.port)}>
            <Text style={styles.hostName}>{item.name}</Text>
            <Text style={styles.hostIp}>{item.host}:{item.port}</Text>
          </TouchableOpacity>
        )}
      />

      <TextInput
        placeholder="Enter Host IP (e.g. 192.168.43.1)"
        value={ipAddress}
        onChangeText={setIpAddress}
        style={styles.input}
      />
      <TextInput
        placeholder="Enter Room ID"
        value={roomId}
        onChangeText={setRoomId}
        keyboardType="number-pad"
        style={styles.input}
      />

      <TouchableOpacity style={styles.primaryBtn} onPress={() => handleConnect(ipAddress, PORT)}>
        <Text style={styles.btnText}>Connect to Host</Text>
      </TouchableOpacity>

      {status === 'FAILED' && (
        <TouchableOpacity style={styles.warningBtn} onPress={() => handleConnect(ipAddress, PORT)}>
          <Text style={styles.btnText}>Reconnect</Text>
        </TouchableOpacity>
      )}

      {(status === 'CONNECTED' || status === 'RINGING') && (
        <TouchableOpacity
          style={styles.successBtn}
          onPress={handleStartVideoCall}
          disabled={status === 'RINGING'}
        >
          <Text style={styles.btnText}>
            {status === 'RINGING' ? 'Calling Host...' : 'Start Video Call'}
          </Text>
        </TouchableOpacity>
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
  statusText: { fontSize: 16, fontWeight: '600', marginBottom: 10 },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', marginTop: 10, marginBottom: 6 },
  list: { maxHeight: 140, marginBottom: 12 },
  emptyText: { color: '#777', fontStyle: 'italic', marginBottom: 8 },
  hostItem: { padding: 12, backgroundColor: '#eef6ff', borderRadius: 8, marginBottom: 8 },
  hostName: { fontWeight: 'bold', fontSize: 15, color: '#0056b3' },
  hostIp: { fontSize: 13, color: '#444' },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, marginBottom: 10 },
  primaryBtn: { backgroundColor: '#007AFF', padding: 14, borderRadius: 8, alignItems: 'center', marginBottom: 10 },
  warningBtn: { backgroundColor: '#FF9500', padding: 14, borderRadius: 8, alignItems: 'center', marginBottom: 10 },
  successBtn: { backgroundColor: '#34C759', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
});

export default ClientScreen;
