// Lightweight smoke test: boots the Express app and checks /health.
// Does not require a database, so it is safe to run in any environment.

import { app } from '../src/server.js';

const server = app.listen(0, async () => {
  const { port } = server.address();
  try {
    const res = await fetch(`http://127.0.0.1:${port}/health`);
    const body = await res.json();
    if (!res.ok || body.ok !== true) {
      throw new Error(`unexpected /health response: ${res.status} ${JSON.stringify(body)}`);
    }
    console.log('smoke: server boots and /health is OK');
    server.close(() => process.exit(0));
  } catch (err) {
    console.error('smoke failed:', err.message);
    server.close(() => process.exit(1));
  }
});
