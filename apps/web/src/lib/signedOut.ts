/**
 * When this account signs in on another device, the server ends the session here. Remember why,
 * go to the sign-in page, and say so there.
 */
const KEY = 'qr-signed-out';
const LOGIN = '/xodimlar';

export function signedOutElsewhere(): void {
  sessionStorage.setItem(KEY, 'replaced');
  if (window.location.pathname !== LOGIN) window.location.assign(LOGIN);
}

/** True once, on the sign-in page right after such a sign-out. */
export function takeSignedOutElsewhere(): boolean {
  const was = sessionStorage.getItem(KEY) === 'replaced';
  sessionStorage.removeItem(KEY);
  return was;
}
