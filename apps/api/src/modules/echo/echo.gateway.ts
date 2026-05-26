import { WebSocketGateway } from '@nestjs/websockets';

@WebSocketGateway({
  namespace: '/echo',
  cors: {
    origin: (process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173').split(','),
  },
})
export class EchoGateway {}
