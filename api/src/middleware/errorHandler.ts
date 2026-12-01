import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError";
import { logger } from "../utils/logger";

export function errorHandler(err: Error, req: Request, res: Response, next: NextFunction) {
// logger is an object made by pino; .error() is one of its methods.
// It PRINTS err (message, statusCode, file + line) to the terminal for me.
// It does NOT change err — message/statusCode were already set by new AppError(...).
// The user never sees this; they only get the safe reply below.

logger.error(err);

//was this error created from AppError class ?
    if (err instanceof AppError) {
        return res.status(err.statusCode).json({ message: err.message });
    }

    return res.status(500).json({ message: "Something went wrong" });
}