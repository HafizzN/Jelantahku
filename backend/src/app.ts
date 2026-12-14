import fs from "fs";
import path from "path";
import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { DomainError } from "./lib/domain";
import { attachActor } from "./middleware/auth";
import { adminRouter } from "./routes/admin";
import { apiRouter } from "./routes/api";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    })
  );

  const allowedOrigin = process.env.CORS_ORIGIN;
  app.use(
    cors({
      origin: allowedOrigin
        ? allowedOrigin.split(",").map((s) => s.trim())
        : true,
      credentials: true,
    })
  );

  app.use(express.json({ limit: "2mb" }));
  app.use(cookieParser());
  app.use(attachActor);

  app.use("/api/admin", adminRouter);
  app.use("/api", apiRouter);

  // Serve built Vue 3 + Vite SPA in production (ideal for unified Render hosting)
  const frontendDist = path.resolve(__dirname, "../../frontend/dist");
  if (fs.existsSync(frontendDist)) {
    app.use(express.static(frontendDist));
    app.get("/{*splat}", (req, res, next) => {
      if (req.path.startsWith("/api")) return next();
      res.sendFile(path.join(frontendDist, "index.html"));
    });
  }

  // Express 5 error handler
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof DomainError) {
      const statusMap: Record<string, number> = {
        UNAUTHENTICATED: 401,
        INVALID_CREDENTIALS: 401,
        FORBIDDEN: 403,
        FORBIDDEN_STAFF_FINANCE: 403,
        ACCOUNT_DISABLED: 403,
        NOT_FOUND: 404,
        SLOT_NOT_FOUND: 404,
        EMAIL_EXISTS: 409,
        SLOT_FULL: 409,
        TANK_FULL: 409,
        RATE_LIMITED: 429,
      };
      const status = statusMap[err.code] || 400;
      res.status(status).json({
        ok: false,
        code: err.code,
        error: err.message,
        details: err.details,
      });
      return;
    }

    console.error("[Express5 Error]", err);
    res.status(500).json({
      ok: false,
      code: "INTERNAL_ERROR",
      error: err?.message || "Terjadi kesalahan internal server",
    });
  });

  return app;
}
