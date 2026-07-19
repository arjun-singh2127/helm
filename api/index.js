// Vercel serverless entry point.
//
// Vercel's Node runtime accepts a request handler as the default export.
// An Express app is itself a `(req, res)` handler, so exporting `app`
// runs the whole API as a single function. Requests reach here via the
// rewrites in vercel.json (`/api/*` and `/health`), and Express routes on
// the original request path.
import { app } from '../src/server.js';

export default app;
