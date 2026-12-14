# Optional cloud preview

Cloud.js selects the local demo when either public setting is missing. With both settings it enables the cloud preview for testing email accounts, a shared photo feed, likes, author deletion and live one-to-one conversations. Demo data is never migrated. Cloud features need Clerk and Convex accounts and an internet connection.

## Prepare a development environment

1. In a development Clerk application, enable email/password with email code verification. Create the Convex JWT template named `convex`. Use an email-only registration policy with no extra required fields. This preview does not handle MFA or password resets.
2. Install the locked dependencies in an Expo 54 checkout. Use the included development SDK versions for testing only. Some Clerk packages declare a newer React peer range than the React 19.1.0 version supplied with this Expo project.

```sh
npm ci
npx convex dev
```

3. Select a development deployment. Set `CLERK_JWT_ISSUER_DOMAIN` in that deployment's environment to the HTTPS issuer from the Clerk template. If the first sync is waiting for this value, set it and retry. Keep the dev process running. Confirm the deployment has loaded the schema, auth configuration and social functions.
4. In the project's ignored .env.local, set `EXPO_PUBLIC_CONVEX_URL` to the development URL and `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` to the matching public test key. Never include a Clerk secret key or Convex deploy key in the app.
5. In another terminal, run the cloud entry.

```sh
npx expo start --clear
```

For local demo mode, leave the public settings unset and restart Metro. If cloud mode is configured, the sign-in screen also includes a local demo button.

## Verify before release

Run `npm test` and `npm run check`. Tests use a fake DB and do not validate live credentials, schema enforcement, bundling or subscriptions. With two separate devices, create test accounts and verify the second sees a new photo and like without refreshing. Test messages both ways. A third account must not see that conversation. Sign out on each device.

## Data and limits

Use test content only. Clerk hosts account information. Convex stores usernames, photos, captions, likes and messages. All members can see shared posts and usernames. Messages are filtered by membership on the server, not end-to-end encrypted. Removing an author's post also removes its image and likes. Local logout or clearing device storage does not delete server records. The local demo landing page does not cover this cloud configuration.

The feed returns 25 posts, the directory returns up to 100 profiles, and chats show the newest 100 messages. Images are stored as small database records with a 650,000 byte limit. The local demo's stories, saved posts, follows and comments are not synced. Before a public release, add moderation, cloud account deletion, recovery, monitoring, release signing, and an appropriate privacy notice.
