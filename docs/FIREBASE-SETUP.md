# Firebase Console Setup & Security Rules Guide

## 1. Firebase Project Setup
- **Project ID**: `api-creater-887ef`
- **Auth Domain**: `api-creater-887ef.firebaseapp.com`
- **Storage Bucket**: `api-creater-887ef.firebasestorage.app`

### Enable the following in the Firebase Console:
1. **Authentication**:
   - Enable **Email/Password** provider.
   - (Optional) Enable **Google** sign-in provider.
   - Add authorized domains: `localhost`, `127.0.0.1`, and your production domain.
2. **Cloud Firestore**:
   - Create Firestore Database in production mode (default region `us-central1` or closest to users).
   - Deploy `firestore.rules` provided in this repository.

---

## 2. Firestore Security Rules

See [firestore.rules](file:///e:/api%20creater/firestore.rules) in the project root:
- Users can read and write only their own document in `users/{userId}`.
- Sensitive user fields (`role`, `status`, `apiSlotLimit`) cannot be elevated by the client.
- Users can query and read only their own API keys (`apiKeys`).
- API key creation is validated to prevent client forgery.
