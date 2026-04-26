import { spawn } from "node:child_process";
import { createServer } from "node:net";

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const useShell = process.platform === "win32";
const processes = [];

if (await isPortAvailable(8787)) {
  processes.push(spawn(npm, ["run", "server"], { stdio: "inherit", shell: useShell }));
} else {
  console.log("Backend port 8787 is already in use, reusing the running server.");
}

processes.push(spawn(npm, ["run", "dev"], { stdio: "inherit", shell: useShell }));

function shutdown() {
  for (const child of processes) {
    if (!child.killed) child.kill();
  }
}

process.on("SIGINT", () => {
  shutdown();
  process.exit(0);
});

process.on("SIGTERM", () => {
  shutdown();
  process.exit(0);
});

function isPortAvailable(port) {
  return new Promise((resolve) => {
    const tester = createServer()
      .once("error", () => resolve(false))
      .once("listening", () => {
        tester.close(() => resolve(true));
      })
      .listen(port);
  });
}
