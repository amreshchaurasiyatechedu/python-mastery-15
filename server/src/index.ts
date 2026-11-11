import { config } from "./config.js";
import { app } from "./app.js";
import { submitExpiredExams } from "./routes.js";

const server = app.listen(config.API_PORT, () => {
  console.info(`Python Mastery API listening on http://localhost:${config.API_PORT}`);
});

const autoSubmitTimer = setInterval(() => void submitExpiredExams(), 10_000);
autoSubmitTimer.unref();

function shutdown() {
  clearInterval(autoSubmitTimer);
  server.close((error) => {
    if (error) {
      console.error("Could not shut down the API cleanly", error);
      process.exitCode = 1;
    }
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
