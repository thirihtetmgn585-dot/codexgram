# Codexgram

A local Expo / React Native social app demo. Start with Node.js and npm.

```sh
npm ci
npx tsc --noEmit
npx expo start --offline
```

Press w for web or use a compatible Expo Go client. Choose Open demo. The web layout supports scrolling and keeps navigation in view.

## Demo features

- Share and delete photo posts. Search by caption, location or username.
- Follow sample authors, like, comment and bookmark. Find saved items under Profile.
- Tap Your story to add, replace or remove a photo. Your story expires after 24 hours.
- Edit your display name, bio and photo. Open individual local conversations in Messages.
- AsyncStorage retains the demo data after logout. To clear it, clear the app or site data for this device. Use small test photos and avoid sensitive information.

## Scope

Sample people, follower counts and notifications are simulated. Messages are local and never delivered to another user. External demo images require internet access. The local demo does not use authentication or cloud sync. Monitoring and signed store releases are not configured. The EAS profiles are build configuration only.

Course reference: https://www.youtube.com/watch?v=FegYRu-swbA

## Cloud preview

See [CLOUD.md](CLOUD.md) for Clerk and Convex configuration, its setup requirements, data handling and limits. Run the local handler tests with `node --test cloud.test.mjs`. The EAS preview profile targets an Android APK.
