import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { RTCView } from 'react-native-webrtc';

const CallView = ({ localStream, remoteStream, onEndCall, session }: any) => {
    const [isMuted, setIsMuted] = useState(false);
    const [isCameraOff, setIsCameraOff] = useState(false);

    const toggleMic = () => {
        const nextMuted = !isMuted;
        session?.setAudioEnabled(!nextMuted);
        setIsMuted(nextMuted);
    };

    const toggleCam = () => {
        const nextCameraOff = !isCameraOff;
        session?.setVideoEnabled(!nextCameraOff);
        setIsCameraOff(nextCameraOff);
    };

    return (
        <View style={styles.container}>
            {remoteStream && (
                <RTCView
                    streamURL={remoteStream.toURL()}
                    style={styles.remoteVideo}
                    objectFit="cover"
                />
            )}

            {localStream && !isCameraOff && (
                <RTCView
                    streamURL={localStream.toURL()}
                    style={styles.localVideo}
                    zOrder={1}
                />
            )}

            <View style={styles.controls}>
                <TouchableOpacity
                    style={[styles.controlBtn, isMuted && styles.activeControlBtn]}
                    onPress={toggleMic}
                >
                    <Text style={styles.controlText}>{isMuted ? 'Unmute' : 'Mute'}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.controlBtn, isCameraOff && styles.activeControlBtn]}
                    onPress={toggleCam}
                >
                    <Text style={styles.controlText}>{isCameraOff ? 'Cam On' : 'Cam Off'}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.controlBtn}
                    onPress={() => session?.switchCamera()}
                >
                    <Text style={styles.controlText}>Switch</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.controlBtn, styles.endBtn]}
                    onPress={onEndCall}
                >
                    <Text style={styles.controlText}>End</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#000' },
    remoteVideo: { flex: 1 },
    localVideo: {
        position: 'absolute',
        top: 20,
        right: 20,
        width: 110,
        height: 160,
        borderRadius: 8,
    },
    controls: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        paddingVertical: 16,
        paddingHorizontal: 10,
        backgroundColor: 'rgba(20, 20, 20, 0.9)',
    },
    controlBtn: {
        backgroundColor: '#3A3A3C',
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: 24,
        minWidth: 72,
        alignItems: 'center',
    },
    activeControlBtn: { backgroundColor: '#FF9500' },
    endBtn: { backgroundColor: '#FF3B30' },
    controlText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
});

export default CallView;
