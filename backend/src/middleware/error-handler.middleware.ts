import { Request, Response, NextFunction, ErrorRequestHandler } from 'express';
import mongoose from 'mongoose';
import { AppError } from '../shared/errors/app-error';
import { HttpStatus } from '../constants/http-status.constant';
import { ErrorCode } from '../constants/error-codes.constant';
import { logger } from '../config/logger.config';

export const errorHandler: ErrorRequestHandler = (
  err: Error | AppError,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  if (err instanceof AppError) {
    logger.warn(`Operational Error [${err.errorCode}]: ${err.message}`, {
      path: req.path,
      method: req.method,
    });

    res.status(err.statusCode).json({
      success: false,
      errorCode: err.errorCode,
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // Handle malformed JSON bodies safely
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(HttpStatus.BAD_REQUEST).json({
      success: false,
      errorCode: ErrorCode.VALIDATION_ERROR,
      message: 'Malformed JSON request payload.',
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // Handle Mongoose CastError (invalid ObjectId)
  if (err instanceof mongoose.Error.CastError) {
    res.status(HttpStatus.BAD_REQUEST).json({
      success: false,
      errorCode: ErrorCode.VALIDATION_ERROR,
      message: 'Invalid identifier format.',
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // Handle Mongoose ValidationError
  if (err instanceof mongoose.Error.ValidationError) {
    res.status(HttpStatus.BAD_REQUEST).json({
      success: false,
      errorCode: ErrorCode.VALIDATION_ERROR,
      message: 'Data validation failed.',
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // Handle MongoDB duplicate key errors (code 11000)
  const mongoErr = err as { code?: number };
  if (mongoErr.code === 11000) {
    res.status(HttpStatus.CONFLICT).json({
      success: false,
      errorCode: ErrorCode.CONFLICT,
      message: 'A record with the same unique identifier already exists.',
      timestamp: new Date().toISOString(),
    });
    return;
  }

  logger.error(`Unhandled Exception on ${req.method} ${req.path}`, {
    name: err.name,
    message: err.message,
  });

  // Never expose stack traces or internal details to HTTP clients
  res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
    success: false,
    errorCode: ErrorCode.INTERNAL_ERROR,
    message: 'An unexpected internal server error occurred.',
    timestamp: new Date().toISOString(),
  });
};
