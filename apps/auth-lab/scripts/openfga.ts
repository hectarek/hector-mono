import { origins } from "../lab/origins";

// Starts the real OpenFGA server that lesson 10 talks to, if it's installed.
// It keeps everything in memory and answers only on this machine.
export function startOpenFga() {
  const program = Bun.which("openfga");
  if (!program) return null;
  return Bun.spawn(
    [
      program,
      "run",
      `--http-addr=${new URL(origins.openfga).host}`,
      "--grpc-addr=127.0.0.1:4107",
      "--playground-enabled=false",
      "--metrics-enabled=false",
      "--log-level=error",
      // Off by default. Lesson 10 needs a cache to show an old answer, and ten
      // minutes to leave time for reading.
      "--check-query-cache-enabled=true",
      "--check-query-cache-ttl=10m",
    ],
    { stdout: "ignore", stderr: "inherit" },
  );
}
