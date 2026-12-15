import { View, Text, StatusBar, TouchableOpacity, } from 'react-native'
import React, { useState } from 'react'
import { Styles } from './Styles'
import HostScreen from '../HostScreen/HostScreen';
import ClientScreen from '../ClientScreen/ClientScreen';

const HomeScreen = () => {
    const [mode, setMode] = useState<'home' | 'host' | 'client'>('home');
    const back = () => setMode('home');

    return (
        <View style={Styles.container}>
            <StatusBar
                barStyle="dark-content"
                backgroundColor="#ffffff"
            />
            {mode === 'home' && (
                <View style={Styles.callTxt}>
                    <Text style={Styles.localCall}>LocalCall</Text>
                    <Text style={Styles.longTxt}>
                        Local peer-to-peer video calling (same Wi-Fi, no cloud)
                    </Text>
                    <TouchableOpacity
                        style={Styles.btn}
                        activeOpacity={0.7}
                        onPress={() => setMode('host')}>
                        <Text style={Styles.btnText}>Start as Host</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[Styles.btn, Styles.btnOutline]}
                        activeOpacity={0.7}
                        onPress={() => setMode('client')}>
                        <Text style={[Styles.btnText, Styles.btnOutlineText]}>Join as Client</Text>
                    </TouchableOpacity>
                    <Text style={Styles.longTxt}>
                        - By Preeti Singh
                    </Text>
                </View>
            )}
            {mode === 'host' && <HostScreen onBack={back} />}
            {mode === 'client' && <ClientScreen onBack={back} />}
        </View>
    )
}

export default HomeScreen