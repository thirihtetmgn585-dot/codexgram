# Optional cloud preview

The default entry remains the offline demo. Cloud.js is a separate Expo entry for testing email accounts, a shared photo feed, likes, author deletion and live one-to-one conversations. Demo data is never migrated. Cloud features need Clerk and Convex accounts and an internet connection.

## Prepare a development environment

1. In a development Clerk application, enable email/password with email code verification. Create the Convex JWT template named `convex`. Use an email-only registration policy with no extra required fields. This preview does not handle MFA or password resets.
2. Install the SDKs in a development checkout of this Expo 54 project.

```sh
npm ci
npx expo install expo-secure-store expo-auth-session expo-web-browser expo-crypto expo-linking expo-constants
npm install @clerk/expo@~3.1.0 convex@1 base64-js
npx convex dev
```

3. Select a development deployment. Set `CLERK_JWT_ISSUER_DOMAIN` in that deployment's environment to the HTTPS issuer from the Clerk template. If the first sync is waiting for this value, set it and retry. Keep the dev process running. Confirm the deployment has loaded the schema, auth configuration and social functions.
4. In the project's ignored .env.local, set `EXPO_PUBLIC_CONVEX_URL` to the development URL and `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` to the matching public test key. Never include a Clerk secret key or Convex deploy key in the app.
5. In another terminal, run the cloud entry.

```sh
npm pkg set main=Cloud.js
npx expo start --clear
```

To restore the local-only entry, run `npm pkg set main=node_modules/expo/AppEntry.js` and restart Metro. The original entry also works without installing cloud dependencies.

## Verify before release

Run `node --test cloud.test.mjs` and `npx tsc --noEmit`. Tests use a fake DB and do not validate live credentials, schema enforcement, bundling or subscriptions. With two separate devices, create test accounts and verify the second sees a new photo and like without refreshing. Test messages both ways. A third account must not see that conversation. Sign out on each device.

## Data and limits

Use test content only. Clerk hosts account information. Convex stores usernames, photos, captions, likes and messages. All members can see shared posts and usernames. Messages are filtered by membership on the server, not end-to-end encrypted. Removing an author's post also removes its image and likes. Local logout or clearing device storage does not delete server records. The local demo landing page does not cover this cloud configuration.

The feed returns 25 posts, the directory returns up to 100 profiles, and chats show the newest 100 messages. Images are stored as small database records with a 650,000 byte limit. The local demo's stories, saved posts, follows and comments are not synced. Before a public release, add moderation, cloud account deletion, recovery, monitoring, release signing, and an appropriate privacy notice.
