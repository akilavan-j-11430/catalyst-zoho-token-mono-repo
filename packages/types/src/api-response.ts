/** The envelope `apps/server` answers a successful request with. */
export interface RecordResponse<T> {
  status: "success";
  data: T;
}

/** The envelope `apps/server` answers a failed request with. `field` names the input a 400
 *  rejected, so a form can show the problem on that field. */
export interface ErrorResponse {
  status: "error";
  message: string;
  field?: string;
}
