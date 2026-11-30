import { spawn } from "node:child_process";
import { watch } from "node:fs";
import { utimes } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const prepareScript = path.join(root, "scripts", "prepare-next.mjs");
const pageFile = path.join(root, "app", "page.js");
const nextCli = path.join(root, "node_modules", "next", "dist", "bin", "next");
const watchedRootFiles = new Set(["index.html", "script.js", "showcase.js"]);
const watchers = [];

let server;
let debounceTimer;
let preparing = false;
let prepareAgain = false;

function schedulePrepare() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    if (preparing) {
      prepareAgain = true;
      return;
    }

    preparing = true;
    console.log("\nSite source changed; refreshing generated files...");
    const preparation = spawn(process.execPath, [prepareScript], {
      cwd: root,
      stdio: "inherit"
    });

    preparation.once("error", error => {
      console.error("Could not run the site preparation script:", error);
      preparing = false;
    });

    preparation.once("exit", async code => {
      preparing = false;
      if (code !== 0) {
        console.error(`Site preparation failed with exit code ${code}.`);
      } else {
        try {
          const now = new Date();
          await utimes(pageFile, now, now);
          console.log("Development page refreshed.");
        } catch (error) {
          console.error("Could not trigger a page refresh:", error);
        }
      }

      if (prepareAgain) {
        prepareAgain = false;
        schedulePrepare();
      }
    });
  }, 350);
}

watchers.push(watch(root, (_eventType, filename) => {
  if (filename === null || watchedRootFiles.has(path.basename(filename.toString()))) {
    schedulePrepare();
  }
}));
watchers.push(watch(path.join(root, "images"), { recursive: true }, schedulePrepare));
watchers.push(watch(path.join(root, "public", "assets"), { recursive: true }, schedulePrepare));

server = spawn(process.execPath, [nextCli, "dev", ...process.argv.slice(2)], {
  cwd: root,
  stdio: "inherit"
});

server.once("error", error => {
  console.error("Could not start the Next.js development server:", error);
  watchers.forEach(watcher => watcher.close());
  process.exitCode = 1;
});

server.once("exit", (code, signal) => {
  clearTimeout(debounceTimer);
  watchers.forEach(watcher => watcher.close());
  process.exitCode = code ?? (signal ? 1 : 0);
});

process.once("SIGINT", () => server.kill("SIGINT"));
process.once("SIGTERM", () => server.kill("SIGTERM"));
