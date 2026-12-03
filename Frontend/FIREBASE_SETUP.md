# Firebase setup for Trace

## Web app configuration

1. Open the Firebase project `trace-f61b3` in the Firebase Console.
2. In **Authentication → Sign-in method**, enable **Email/Password** and **Google**. Add a support email for Google sign-in.
3. In **Authentication → Settings → Authorized domains**, make sure `localhost` is present for local development and add the production hostname after deployment. Add hostnames only, without `https://` or a path.
4. In **Project settings → General → Your apps**, register a Web app if one does not exist, then copy its Firebase web configuration.
5. Copy `.env.example` to `.env.local` in this `Frontend` directory and fill in the web app values. `VITE_FIREBASE_PROJECT_ID` should remain `trace-f61b3` unless the backend is intentionally moved to a different Firebase project.
6. Restart Vite after changing `.env.local`.

The Firebase web config is intended for browser use. Do not put a service-account JSON or private key in the frontend. `.env.local` is ignored by Git.

## Profile photos

Profile photos upload through the authenticated Spring Boot API to Cloudinary. Configure `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in the backend run configuration. Keep the API secret server-side; the browser only receives the resulting secure image URL.

## Spring Boot Admin SDK credentials

The backend uses Application Default Credentials. For local development, authenticate the Google Cloud SDK with an account that has access to the Firebase project, or set `GOOGLE_APPLICATION_CREDENTIALS` to a service-account JSON file stored outside the repository. Keep that file private. Set `FIREBASE_PROJECT_ID=trace-f61b3` if your environment uses another project by default.

The Spring interceptor verifies the Firebase ID token sent in `Authorization: Bearer <token>` on `/api/deliveries/**`. The frontend API client obtains a fresh ID token from the signed-in Firebase user and attaches it to delivery requests.


Set `FRONTEND_ORIGIN` to the exact frontend origin when it differs from `http://localhost:5173`.
