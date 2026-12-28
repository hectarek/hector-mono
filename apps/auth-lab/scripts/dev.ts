import { createServer } from "vite";
import { answerLessonPage } from "../lab/api";
import { createLab } from "../lab/lab";
import { servers } from "../lab/servers/all";

// Starts everything: the demo servers, each on its own port, and the lesson
// pages on http://localhost:3107.

// `redirect: "manual"` keeps fetch from following redirects by itself, so a
// lesson can show each one.
const lab = await createLab((request) =>
  fetch(request, { redirect: "manual" }),
);

// 127.0.0.1 only, so nothing else on your network can reach these.
const hostname = "127.0.0.1";
for (const [origin, answer] of Object.entries(servers)) {
  Bun.serve({
    hostname,
    port: new URL(origin).port,
    fetch: (request) => answer(lab.world, request),
  });
}
Bun.serve({
  hostname,
  port: 4100,
  fetch: (request) => answerLessonPage(lab, request),
});

const pages = await createServer();
await pages.listen();
pages.printUrls();
