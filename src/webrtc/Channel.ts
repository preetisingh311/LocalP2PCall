import TcpSocket from 'react-native-tcp-socket';

export const PORT = 8988;

export type SignalMsg = {
  type:
    | 'call_request'
    | 'call_accepted'
    | 'call_rejected'
    | 'ready'
    | 'offer'
    | 'answer'
    | 'candidate'
    | 'bye';
  roomId?: string;
  sdp?: any;
  candidate?: any;
};

/** Newline-delimited JSON over a TCP socket (local signaling, no cloud). */
export class Channel {
  onMessage: (m: SignalMsg) => void = () => {};
  onClose: () => void = () => {};
  private buf = '';
  private closed = false;

  constructor(private socket: any) {
    socket.on('data', (d: any) => {
      this.buf += d.toString();
      let i: number;
      while ((i = this.buf.indexOf('\n')) >= 0) {
        const line = this.buf.slice(0, i).trim();
        this.buf = this.buf.slice(i + 1);
        if (!line) continue;
        try {
          this.onMessage(JSON.parse(line));
        } catch {}
      }
    });
    const end = () => {
      if (this.closed) return;
      this.closed = true;
      this.onClose();
    };
    socket.on('close', end);
    socket.on('error', end);
  }

  send(m: SignalMsg) {
    if (this.closed) return;
    try {
      this.socket.write(JSON.stringify(m) + '\n');
    } catch {}
  }

  close() {
    this.closed = true;
    try {
      this.socket.destroy();
    } catch {}
  }
}

/** HOST: listen for one client at a time. */
export function startHostServer(onChannel: (c: Channel) => void) {
  const server = TcpSocket.createServer((socket: any) => onChannel(new Channel(socket)));
  server.listen({ port: PORT, host: '0.0.0.0' });
  return server;
}

/** CLIENT: connect to the host found via NSD. */
export function connectToHost(host: string, port: number): Promise<Channel> {
  return new Promise((resolve, reject) => {
    const socket = TcpSocket.createConnection({ host, port }, () => resolve(new Channel(socket)));
    socket.on('error', reject);
  });
}
