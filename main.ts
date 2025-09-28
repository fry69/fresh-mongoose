import { App, staticFiles } from "fresh";
import { define, type State } from "./utils.ts";
// import mongoose from "mongoose"; // This will not work with Vite

// Workaround for using mongoose with Vite
// Reference: https://github.com/Automattic/mongoose#importing
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const mongoose = require("mongoose");

const DEFAULT_TIMEOUT_SECONDS = 2;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('Connection timed out.'));
    }, timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

(async () => {
  try {
    const timeoutSecondsOverride = Deno.env.get("MONGODB_TIMEOUT");
    const parsedTimeoutSeconds = timeoutSecondsOverride
      ? Number(timeoutSecondsOverride)
      : NaN;

    const connectionTimeoutSeconds = Number.isFinite(parsedTimeoutSeconds) && parsedTimeoutSeconds > 0
      ? parsedTimeoutSeconds
      : DEFAULT_TIMEOUT_SECONDS;

    const connectionTimeoutMs = connectionTimeoutSeconds * 1_000;

    console.log(
      `Attempting to connect to MongoDB (timeout ${connectionTimeoutSeconds}s)...`,
    );
    await withTimeout(
      mongoose.connect("mongodb://127.0.0.1:27017/test"),
      connectionTimeoutMs,
    );
    console.log("Connected!");
  } catch (error) {
    console.error("Failed to connect to MongoDB:", error);
  } finally {
    console.log("Connection attempt finished.");
  }
})();

export const app = new App<State>();

app.use(staticFiles());

// Pass a shared value from a middleware
app.use(async (ctx) => {
  ctx.state.shared = "hello";
  return await ctx.next();
});

// this is the same as the /api/:name route defined via a file. feel free to delete this!
app.get("/api2/:name", (ctx) => {
  const name = ctx.params.name;
  return new Response(
    `Hello, ${name.charAt(0).toUpperCase() + name.slice(1)}!`,
  );
});

// this can also be defined via a file. feel free to delete this!
const exampleLoggerMiddleware = define.middleware((ctx) => {
  console.log(`${ctx.req.method} ${ctx.req.url}`);
  return ctx.next();
});
app.use(exampleLoggerMiddleware);

// Include file-system based routes here
app.fsRoutes();
