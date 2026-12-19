import {
  AuthenticationDetails, CognitoUser, CognitoUserPool, type CognitoUserSession,
} from "amazon-cognito-identity-js";

const pool = new CognitoUserPool({
  UserPoolId: import.meta.env.VITE_USER_POOL_ID,
  ClientId: import.meta.env.VITE_CLIENT_ID,
});

/** Result of a sign-in attempt. "newPassword" means Cognito wants a permanent password. */
export type SignInResult = { kind: "ok" } | { kind: "newPassword"; complete: (pw: string) => Promise<void> };

/** Sign in with email + password. Handles the first-login password change for admin-created users. */
export function signIn(email: string, password: string): Promise<SignInResult> {
  const user = new CognitoUser({ Username: email, Pool: pool });
  return new Promise((resolve, reject) => {
    user.authenticateUser(new AuthenticationDetails({ Username: email, Password: password }), {
      onSuccess: () => resolve({ kind: "ok" }),
      onFailure: reject,
      newPasswordRequired: () =>
        resolve({
          kind: "newPassword",
          complete: (pw) =>
            new Promise<void>((res, rej) =>
              user.completeNewPasswordChallenge(pw, {}, { onSuccess: () => res(), onFailure: rej }),
            ),
        }),
    });
  });
}

/** Sign the current user out and clear stored tokens. */
export function signOut(): void {
  pool.getCurrentUser()?.signOut();
}

/** Return the current ID token (refreshed if needed), or null when signed out. */
export function getIdToken(): Promise<string | null> {
  const user = pool.getCurrentUser();
  if (!user) return Promise.resolve(null);
  return new Promise((resolve) => {
    user.getSession((err: Error | null, s: CognitoUserSession | null) =>
      resolve(err || !s?.isValid() ? null : s.getIdToken().getJwtToken()),
    );
  });
}
