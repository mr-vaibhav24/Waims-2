import { createWaimsCollabServer } from './server';

const port = Number(process.env.COLLAB_PORT || 1234);
const address = process.env.COLLAB_HOST || '127.0.0.1';

const { server } = createWaimsCollabServer({ port, address });

server
  .listen()
  .then(() => {
    // nosemgrep: detect-insecure-websocket -- log text only; TLS (wss) is terminated by the Caddy proxy in front of this internal service
    console.log(`[waims-collab] Hocuspocus Yjs server listening on ws://${address}:${port}`);
  })
  .catch((err) => {
    console.error('[waims-collab] Failed to start collaboration server', err);
    process.exit(1);
  });

const shutdown = async () => {
  console.log('[waims-collab] Shutting down...');
  await server.destroy();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
