/** A failure the route chose a status for. `errorHandler` answers it with that status. */
export class HttpError extends Error {
  readonly status: number;
  readonly code: string;

  private constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
  }

  static BadRequest(message: string): HttpError {
    return new HttpError(400, "BAD_REQUEST", message);
  }

  static Unauthorized(message: string): HttpError {
    return new HttpError(401, "UNAUTHORIZED", message);
  }

  static NotFound(message: string): HttpError {
    return new HttpError(404, "NOT_FOUND", message);
  }

  static Conflict(message: string): HttpError {
    return new HttpError(409, "CONFLICT", message);
  }
}
