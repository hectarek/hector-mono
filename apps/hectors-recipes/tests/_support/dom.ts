// A browser (happy-dom) for the screen tests (*.test.tsx), preloaded by `bun run
// test:screens` after preload.ts. That pass runs each file in a fresh global (Bun's
// --isolate): happy-dom replaces fetch, Request, Headers and the timers, and its Headers hide
// cookies as a browser's do, which the rest of the suite can't have.
import { afterEach } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register({ url: "http://localhost:3000/" });

// happy-dom loads no images, yet calls every one complete with no size, which in a browser
// means it failed (RecipePhoto then shows the recipe's tile). A browser calls an image it
// hasn't loaded yet not complete, so the screens see a photo as one still on its way.
Object.defineProperty(HTMLImageElement.prototype, "complete", {
  configurable: true,
  get: () => false,
});

// Each test starts with an empty page. A hook in a preload applies to every test; Testing
// Library is loaded here, not imported above, so it loads with the document in place.
afterEach(async () => {
  const { cleanup } = await import("@testing-library/react");
  cleanup();
});
