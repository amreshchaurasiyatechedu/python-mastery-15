import type { NextFunction, Request, Response } from "express";
import type { User } from "@supabase/supabase-js";
import { authClient } from "./supabase.js";

declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

export class HttpError extends Error {
  public readonly status: number;

  constructor(
    status: number,
    message: string,
  ) {
    super(message);
    this.status = status;
    this.name = "HttpError";
  }
}

export async function requireUser(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = req.header("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) throw new HttpError(401, "A valid Supabase access token is required.");

    const { data, error } = await authClient.auth.getUser(token);
    if (error || !data.user) throw new HttpError(401, "Your session is invalid or expired.");
    req.user = data.user;
    next();
  } catch (error) {
    next(error);
  }
}

export function currentUser(req: Request): User {
  if (!req.user) throw new HttpError(401, "Sign in to continue.");
  return req.user;
}

export function asyncRoute(
  handler: (req: Request, res: Response) => Promise<void>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    void handler(req, res).catch(next);
  };
}
