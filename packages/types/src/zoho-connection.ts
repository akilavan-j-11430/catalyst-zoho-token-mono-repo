/** Whether the signed-in user has a Zoho grant, as every `/api/zoho-connection` route answers. */
export interface ZohoConnectionStatus {
  isConnected: boolean;
}

/** Where `POST /api/zoho-connection/consent` sends the browser: Zoho's consent screen. */
export interface ZohoConsent {
  consentUrl: string;
}

/** What Zoho hands the callback page after consent, posted on to `/api/zoho-connection`. */
export interface ZohoGrantCode {
  code: string;
  state: string;
}
