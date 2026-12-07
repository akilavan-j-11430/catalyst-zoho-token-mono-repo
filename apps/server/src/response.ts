import type { ErrorResponse, RecordResponse } from "@repo/types/api-response";

export function toRecordResponse<T>(data: T): RecordResponse<T> {
  return { status: "success", data };
}

/** `field` names the input a 400 rejected; leave it out for any other failure. */
export function toErrorResponse(message: string, field?: string): ErrorResponse {
  return field === undefined ? { status: "error", message } : { status: "error", message, field };
}
