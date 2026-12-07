import { Router } from "express";
import { ServerPath } from "@repo/routing/server-path";
import { meRouter } from "@/routes/me";
import { sessionRouter } from "@/routes/session";
import { userRouter } from "@/routes/user";
import { zohoConnectionRouter } from "@/routes/zoho-connection";

/** The only place a router mounts, each under its own segment. */
export const serverRouter: Router = Router();

serverRouter.use(ServerPath.Session, sessionRouter);
serverRouter.use(ServerPath.Me, meRouter);
serverRouter.use(ServerPath.Users, userRouter);
serverRouter.use(ServerPath.ZohoConnection, zohoConnectionRouter);
