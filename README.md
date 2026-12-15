# ApplyTrack

ApplyTrack helps job seekers keep track of applications and see which interview comes next. A personal dashboard replaces scattered notes with one searchable list.

![Dashboard with sample applications](docs/dashboard.png)

[View the mobile layout](docs/mobile.png)

## Try it

Choose **Explore live demo** on the sign-in page to experiment with eight sample entries. The demo resets on refresh or exit. Create an account to save your own records in MongoDB.

1. Select **Add application** and enter a company, job title and application date. Location and notes are optional.
2. Open a row and change its status to **Interview**. Pick a local date and time, then save. The next upcoming appointment appears above the list.
3. Search by company, position or location. Filter by status or sort by application date or company. The pipeline always includes the full account.
4. Mark a decision as **Offer** or **Rejected**, or open the entry and confirm deletion. Leaving the Interview stage clears its scheduled time.

## Run locally

Use Node.js 22.16+ on the 22.x line, npm and a running MongoDB server or Atlas database. From the repository root, run the following commands.

```sh
npm ci
node -e "const fs=require('node:fs'); fs.writeFileSync('.env',fs.readFileSync('.env.example','utf8').replace('JWT_SECRET=', 'JWT_SECRET='+require('node:crypto').randomBytes(48).toString('hex')), {flag:'wx'})"
npm run dev
```

The second command creates a local secret once and refuses to overwrite an existing file. The default database is `mongodb://127.0.0.1:27017/applytrack`. For Atlas, set `MONGODB_URI` in `.env` to your connection string including the database name before starting. Keep credentials private.

Open [localhost on port 4000](http://localhost:4000). The dev command builds and serves the app. Restart it after changes. Use `npm run build` and `npm start` separately for deployment. Set the database URI and secret through the host environment, serve over HTTPS and set `NODE_ENV=production` for secure cookies.

## How it works

- React and Vite render the dashboard in `src/main.jsx`. The editor handles forms in `src/Editor.jsx`. Plain CSS handles responsive layouts. Lucide provides icons.
- `src/data.js` centralizes JSON requests. Express serves the built UI and API on one origin. Mutations require the custom `X-ApplyTrack: 1` header.
- `server/app.js` validates inputs, hashes passwords with bcrypt and signs an eight-hour JWT in an HttpOnly SameSite cookie. The server derives ownership from the verified session. Update and delete queries match both owner and record ID.
- `server/models.js` defines users and applications with Mongoose. A unique email index prevents duplicate accounts. A compound index supports listing one owner's applications by date.
- Application dates stay as calendar strings to avoid date shifts. Interview times are stored as UTC instants and displayed in the browser's time zone. `shared.js` defines the status list and local date helper.

| Method | Endpoint | Result |
| --- | --- | --- |
| POST | /api/register | Create an account and session |
| POST | /api/login | Start a session |
| POST | /api/logout | Clear the session cookie |
| GET | /api/jobs | Return signed-in email and applications |
| POST | /api/jobs | Create an application |
| PUT | /api/jobs/:id | Replace editable fields |
| DELETE | /api/jobs/:id | Remove one owned record |

## Verification

Run `npm test`. Node's test runner and Supertest use an isolated MongoDB process. Its first run downloads a MongoDB binary unless `MONGOMS_SYSTEM_BINARY` points to an installed mongod executable. The tests cover authentication, duplicate email, validation, ownership, CRUD and persisted interview times. GitHub Actions runs the build and tests on pushes and pull requests.

The local Edge smoke test exercised demo mode, mobile layout, registration, adding a record, scheduling an interview, reloading, searching and deleting. To repeat it manually, follow the steps above in a new account and refresh after saving. Check that the appointment survives refresh and disappears after deletion.

### Regression checks

| Scenario | How it was checked | Observed result |
| --- | --- | --- |
| Account isolation | A second account listed its jobs and attempted to update and delete another account's record. | The list was empty and both write attempts returned 404. |
| Invalid dates | Submitted February 30 through the API. | The server returned 400 and stored no record. |
| Stale reminders | Changed Interview to Offer while sending the old interview time. | MongoDB stored a null interview time. |
| Dashboard totals | Selected Offer in the eight-record demo using Edge. | The list showed one offer and the pipeline still showed eight total. |

The first three scenarios run in [the API suite](tests/api.test.js). To reproduce the last one, open a fresh demo and select **Offer** in the status filter.

## Limitations

Reminders appear on the dashboard only. Each application supports one upcoming interview. Search and sorting operate on the full account in memory. Concurrent edits use the last saved version. Logging out clears the browser cookie. There is no server-side token revocation, email verification or password recovery.

## AI development experience

OpenAI Codex assisted with implementation, integration tests, browser checks and dependency upgrades. During a read-only review in VS Code, CodeZero (Code0) inspected [the API](server/app.js), [the integration tests](tests/api.test.js) and [the dashboard](src/main.jsx). The review covered four questions. Each suggestion was checked against the implementation and observed behavior.

### 1. Can another account change a record?

Code0 located the owner check in `change()` and suggested testing both PUT and DELETE. The existing two-account test already covered both requests. It confirmed that the second account saw an empty list and received 404 for both writes. The owner constraint stays in the database query.

### 2. What happens to February 30?

Code0 identified `fields()` and proposed a request with `2026-02-30`. Its explanation omitted an important detail. JavaScript can normalize that date to March 2. The API converts the parsed value back to an ISO calendar date and compares it with the input. The test confirmed a 400 response and no saved application.

### 3. Does an offer clear the interview?

Code0 proposed checking the response when an Interview changes to Offer. The original test checked only MongoDB. A new assertion checks the PUT response as well. The test deliberately sends the old appointment, and both the response and stored document must contain `interview: null`. The reset happens in `fields()` before `change()` writes the update.

### 4. Which records should the pipeline count?

Code0 suggested matching the totals to the filtered list. The intended design keeps overall progress visible during a search. Tracing the React props showed that `Summary` receives all jobs while the list renders filtered rows. An Edge check selected Offer and showed one row with eight total applications. The dashboard keeps that behavior.
