import "dotenv/config";
import { createApp } from "./app";
import { ensureInitialized, getDatabaseMode } from "./lib/db";

const PORT = Number(process.env.PORT || 4000);
const app = createApp();

ensureInitialized()
  .then(() => {
    app.listen(PORT, () => {
      console.log(
        `[JelantahKu v2] Express 5 API listening on http://localhost:${PORT} (DB: ${getDatabaseMode()})`
      );
    });
  })
  .catch((err) => {
    console.error("[JelantahKu v2] Failed to initialize database:", err);
    process.exit(1);
  });
