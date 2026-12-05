const appUrl = process.env.NEXT_PUBLIC_APP_URL;

export const APP_URL = appUrl ? new URL(appUrl).origin : "";
export const APP_HOME = APP_URL ? "/" : "/home";
export const APP_SIGN_IN_URL = `${APP_URL}/sign-in`;
