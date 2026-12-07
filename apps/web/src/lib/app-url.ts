/** URLs on this app's own origin. */
export class AppUrl {
  /** `path` as an absolute URL on the origin the page was loaded from - `localhost` under
   *  `catalyst serve`, the AppSail's domain when deployed. */
  static absolute(path: string): string {
    return new URL(path, window.location.origin).toString();
  }
}
