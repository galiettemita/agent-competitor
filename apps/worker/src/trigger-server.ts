import { createServer } from "node:http";
import { runCycle, seedPolledAgentsIfEmpty, isPaused } from "./orchestrate";

/**
 * Tiny HTTP control surface for the worker so the web app's "Run now" button
 * can kick a cycle. POST /trigger runs one cycle (ignored if already running,
 * refused while paused); GET /health is a readiness probe.
 */
export function startTriggerServer(port: number) {
  let running = false;

  const server = createServer((req, res) => {
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(body));
    };

    if (req.method === "GET" && req.url === "/health") {
      isPaused()
        .then((paused) => send(200, { ok: true, running, paused }))
        .catch(() => send(200, { ok: true, running, paused: false }));
      return;
    }

    if (req.method === "POST" && req.url === "/trigger") {
      if (running) return send(409, { error: "A cycle is already running." });
      (async () => {
        if (await isPaused()) {
          return send(409, {
            error: "Worker is paused — resume it from the dashboard to run a cycle.",
          });
        }
        running = true;
        try {
          await seedPolledAgentsIfEmpty();
          const result = await runCycle();
          send(200, { ok: true, ...result });
        } catch (err) {
          send(500, {
            error: err instanceof Error ? err.message : String(err),
          });
        } finally {
          running = false;
        }
      })();
      return;
    }

    send(404, { error: "not found" });
  });

  server.listen(port, () => {
    console.log(`[worker] trigger server listening on :${port}`);
  });
  return server;
}
