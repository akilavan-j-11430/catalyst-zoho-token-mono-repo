import { randomUUID } from "node:crypto";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { ExecutionContext, runWithContext } from "@repo/async-context/async-context";
import { CatalystScope } from "@repo/catalyst-node/catalyst-scope";
import { CatalystSession } from "@repo/catalyst-node/catalyst-session";
import { InvalidInputError } from "@repo/input-validation/invalid-input-error";
import { Logger } from "@repo/logger/logger";
import { HttpError } from "@/http-error";
import { toErrorResponse } from "@/response";

const logger = Logger.for("middleware");

/** Runs the rest of the request inside its own execution context, so its log lines share one
 *  execution id and the Catalyst wrappers find the apps set on it. */
export function initExecutionContext(_req: Request, _res: Response, next: NextFunction): void {
  const context = new ExecutionContext({ executionId: randomUUID(), extras: {} });
  runWithContext(context, next);
}

export function recordRequestTiming(req: Request, res: Response, next: NextFunction): void {
  const startTime = Date.now();
  logger.info(`Request execution started for ${req.method} ${req.originalUrl}`);
  // A listener rather than an await: the timing must never hold the response.
  res.on("finish", () => {
    logger.info(
      `Request execution finished for ${req.method} ${req.originalUrl} -> ${res.statusCode} in ${Date.now() - startTime} ms`,
    );
  });
  next();
}

/** Sets the request's Catalyst app for each scope, in order, before the handler runs. User
 *  with no signed-in caller answers 401; any other scope that fails is a 500. */
export function initCatalystScopes(scopes: CatalystScope[]): RequestHandler {
  return async (req, _res, next) => {
    for (const scope of scopes) {
      try {
        await CatalystSession.setApp(req.headers, scope);
      } catch (error) {
        // A CatalystError carrying only the SDK's code and message - never the headers.
        logger.error(String(error));
        if (scope === CatalystScope.User) {
          throw HttpError.Unauthorized("Sign in to continue.");
        }
        throw error;
      }
    }
    next();
  };
}

/** Last in the chain. Answers an HttpError with its status and a rejected input with 400;
 *  logs anything else and answers it 500 without its message. */
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (error instanceof HttpError) {
    res.status(error.status).json(toErrorResponse(error.message));
    return;
  }
  if (error instanceof InvalidInputError) {
    const field = error.field === "" ? undefined : error.field;
    res.status(400).json(toErrorResponse(error.problem, field));
    return;
  }
  logger.error(error);
  res.status(500).json(toErrorResponse("Something went wrong."));
}
