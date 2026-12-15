import { StyleSheet } from "react-native";

export const Styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: 'white',
        padding: '4%',
    },
    callTxt: {
        flex: 1, justifyContent: 'center', padding: 24, gap: 16
    },
    localCall: {
        fontSize: 28, fontWeight: '700', textAlign: 'center'
    },
    longTxt: {
        textAlign: 'center', marginBottom: 16
    },
    btn: {
    backgroundColor: '#4F46E5',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  btnOutline: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: '#4F46E5',
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  btnOutlineText: { color: '#4F46E5' },
})
