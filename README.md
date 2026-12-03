# Trace Delivery Tracker

Trace is a delivery tracking web app for senders and recipients. Senders can create and manage deliveries, follow shipment progress, and share a private tracking page. Recipients can view updates, confirm receipt, and request a new delivery date.

## What Trace does

- **Accounts:** Sign up or sign in with email and password, or use Google sign-in through Firebase Authentication. Email one-time codes are sent through Brevo as an additional verification step.
- **Delivery overview:** View shipment counts, recent activity, estimated delivery, and the latest progress for a selected shipment.
- **Create and manage shipments:** Save sender and recipient details, recipient email, pickup and delivery addresses, and optional map coordinates. Shipment history is stored per account.
- **Address and route maps:** Get live address suggestions, use the browser’s current location to fill an address, preview a driving route, and see shipment progress on a street map.
- **Progress simulation:** Shipment progress, status, timeline events, and the package marker advance together for project demonstrations. This is simulated movement; Trace does not receive live driver GPS data.
- **Private recipient tracking:** Create, refresh, or revoke a share link and give the recipient the link and confirmation code. The recipient can view status and events without an account, confirm receipt after delivery, and request a different delivery date. The sender can approve or decline that request.
- **Notifications:** View delivery and recipient activity, open the related shipment, and mark individual or all notifications as read.
- **Email updates:** Brevo can email recipients when a package is picked up, out for delivery, or delivered.
- **Profile settings:** Update the phone number and upload a profile picture, stored in Cloudinary.
- **Presentation and accessibility:** Responsive layouts, light and dark themes, animated Trace branding, and user-friendly error messages.

## Application routes

| Path | Page |
| --- | --- |
| `/overview` | Signed-in delivery overview |
| `/shipments` | Create a shipment and view shipment history |
| `/track` | Track a shipment by ID |
| `/track/:trackingId` | Open a particular shipment’s tracking page |
| `/notifications` | Notifications and read controls |
| `/settings` | Profile settings |
| `/login` | Sign in |
| `/signup` | Create an account |
| `/verify-email` | Email verification step |
| `/share/:token` | Recipient’s private tracking page |

## Technology

- **Frontend:** React, Vite, React Leaflet, Leaflet, Motion, and React Icons.
- **Backend:** Java 25, Spring Boot, and Maven.
- **Identity and data:** Firebase Authentication and Cloud Firestore.
- **Email:** Brevo transactional email API.
- **Profile pictures:** Cloudinary.
- **Maps and address services:** OpenStreetMap map tiles, Photon geocoding, and the public OSRM routing service.

## Run locally

### Frontend

1. Install Node.js and npm.
2. In `Frontend`, copy `.env.example` to `.env.local` and set the Firebase web app values. Keep `VITE_API_BASE_URL=http://localhost:8080` for the local backend.
3. Install packages and start Vite:

   ```powershell
   cd Frontend
   Copy-Item .env.example .env.local
   npm install
   npm run dev
   ```

4. In Firebase Authentication, enable Email/Password and Google sign-in and add the local and production hostnames to Authorized domains. See [Frontend/FIREBASE_SETUP.md](Frontend/FIREBASE_SETUP.md) for details.

### Backend

1. Install Java 25. The Maven wrapper is included in `Backend/trace-backend`.
2. Configure Google Application Default Credentials for the Firebase project. For local development, authenticate with Google Cloud SDK or set `GOOGLE_APPLICATION_CREDENTIALS` to a service-account JSON file kept outside this repository.
3. Set the backend variables listed below, then start Spring Boot:

   ```powershell
   cd Backend/trace-backend
   .\mvnw.cmd spring-boot:run
   ```

The backend listens on port `8080` by default. The frontend runs on the Vite development port, normally `5173`.

## Configuration

### Frontend (`Frontend/.env.local`)

| Variable | Purpose |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | Firebase web app API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Authentication domain |
| `VITE_FIREBASE_PROJECT_ID` | Firebase project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase web app storage bucket value |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase web app messaging sender ID |
| `VITE_FIREBASE_APP_ID` | Firebase web app ID |
| `VITE_API_BASE_URL` | Spring Boot API origin; defaults to `http://localhost:8080` |

### Backend environment

| Variable | Purpose |
| --- | --- |
| `PORT` | HTTP port; defaults to `8080` |
| `FIREBASE_PROJECT_ID` | Firebase project; defaults to `trace-f61b3` |
| `FRONTEND_ORIGIN` | Exact frontend origin allowed by CORS; defaults to `http://localhost:5173` |
| `GOOGLE_APPLICATION_CREDENTIALS` | Path to credentials for Firebase Admin and Firestore access |
| `BREVO_API_KEY` | Brevo API key for email OTP and delivery updates |
| `BREVO_SENDER_EMAIL` | Verified sender email configured in Brevo |
| `BREVO_SENDER_NAME` | Sender display name; defaults to `Trace` |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret |

Keep service-account files, Brevo keys, and Cloudinary secrets out of the frontend and out of Git. Frontend Firebase configuration is intended for browser use; do not put Firebase Admin credentials there.

## Data and security notes

- Shipment and notification records are stored in Firestore and scoped to the Firebase account that owns them.
- Authenticated API requests include a Firebase ID token and a verified email OTP session. OTP codes are stored hashed and expire after five minutes; successful verification creates a server-side session that expires after 12 hours.
- Recipient tracking uses an unguessable share token. Receipt confirmation codes are stored as hashes and limited to five attempts.
- Profile photos are uploaded by the backend to Cloudinary; its API secret remains server-side.
- Address suggestions, map tiles, and route previews use public third-party services and require an internet connection.

## API overview

Private API routes require Firebase authentication and a valid email OTP session unless noted.

| Endpoint | Purpose |
| --- | --- |
| `POST /api/auth/email-otp/send` | Send a sign-in code |
| `POST /api/auth/email-otp/verify` | Verify a code and create an OTP session |
| `/api/deliveries` | Create, list, track, and update owned deliveries; manage share links and reschedule decisions |
| `/api/notifications` | List notifications and mark them read |
| `/api/profile` | Read and update profile details; upload a photo |
| `/api/public/tracking/:token` | Public recipient tracking, receipt confirmation, and reschedule requests |
| `GET /api/health/firestore` | Check backend Firestore connectivity |

