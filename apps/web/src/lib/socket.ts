import { io, type Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(`${import.meta.env.VITE_WS_URL as string}/echo`, {
      transports: ['websocket'],
      autoConnect: false,
    });
  }
  return socket;
}
