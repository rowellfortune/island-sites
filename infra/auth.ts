/** Cognito user pool for the TCS team. Groups mirror the shared convention. */
export const userPool = new sst.aws.CognitoUserPool("Users", {
  usernames: ["email"],
});

export const userPoolClient = userPool.addClient("Web");

// One group per role. Only Admin is used in the MVP; others reserved.
for (const name of ["Admin", "Client", "Reviewer", "Transcriber"]) {
  new aws.cognito.UserGroup(`Group${name}`, {
    name,
    userPoolId: userPool.id,
  });
}

/** Identity pool for later direct-to-S3 uploads (client logos). */
export const identityPool = new sst.aws.CognitoIdentityPool("Identity", {
  userPools: [{ userPool: userPool.id, client: userPoolClient.id }],
});
