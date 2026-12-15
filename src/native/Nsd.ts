import { NativeModules, NativeEventEmitter } from 'react-native';

const { NsdModule } = NativeModules;
const emitter = new NativeEventEmitter(NsdModule);

export type Peer = { name: string; host: string; port: number };
console.log('NsdModule =', NativeModules.NsdModule,NsdModule);

export const Nsd = {
  getLocalIpAddress: (): Promise<string> => NsdModule.getLocalIpAddress(),
  register: (name: string, port: number): Promise<string> => NsdModule.register(name, port),
  unregister: () => NsdModule.unregister(),
  startDiscovery: () => NsdModule.startDiscovery(),
  stopDiscovery: () => NsdModule.stopDiscovery(),
  onFound: (cb: (p: Peer) => void) => emitter.addListener('nsdServiceFound', cb),
  onLost: (cb: (p: { name: string }) => void) => emitter.addListener('nsdServiceLost', cb),
};
