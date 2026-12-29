import { join } from "node:path";
import { startOpenFga } from "./openfga";

// Starts everything, and stops it again. OpenFGA runs outside the part that
// restarts when you edit lab/.
const openFga = startOpenFga();
if (!openFga) {
  console.log("OpenFGA isn't installed. Only parts of lesson 10 need it.");
}
const servers = Bun.spawn(
  ["bun", "--watch", join(import.meta.dir, "servers.ts")],
  { stdio: ["inherit", "inherit", "inherit"] },
);

const stop = () => {
  servers.kill();
  openFga?.kill();
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
await servers.exited;
stop();
