# Brainly API

REST API for [Brainly](../brainly-frontend) — a "second brain" app for saving and sharing videos, tweets, documents, links and tags.

Express 5 + TypeScript + MongoDB (Mongoose), JWT auth, bcrypt password hashing.

**Live API:** https://brainly-api-v2v0.onrender.com · health check: [`/api/v1/health`](https://brainly-api-v2v0.onrender.com/api/v1/health)

## Quick start

```bash
npm install
cp .env.example .env     # set MONGODB_URI + JWT_PASSWORD
npm run dev              # builds and starts on http://localhost:3000
npm run seed             # optional demo account + sample notes
```

The seed script prints the demo credentials and a public share link:

```
username: demo
password: demo1234
share:    /share/<hash>
```

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `MONGODB_URI` | ✅ | MongoDB Atlas / local connection string |
| `JWT_PASSWORD` | ✅ | Secret used to sign JWTs |
| `PORT` | — | Defaults to `3000` (Render sets it automatically) |

## Endpoints

| Method | Route | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/health` | — | Health check |
| `POST` | `/api/v1/signup` | — | Create account (username ≥ 3, password ≥ 6) |
| `POST` | `/api/v1/signin` | — | Returns `{ token, username }` |
| `GET` | `/api/v1/content` | Bearer | List notes for the signed-in user |
| `POST` | `/api/v1/content` | Bearer | Add a note (`title`, `link`, `type`, optional `pinned`) |
| `PATCH` | `/api/v1/content/:id` | Bearer | Update `title`, `link`, `type` and/or `pinned` |
| `DELETE` | `/api/v1/content` | Bearer | Delete a note by `contentId` in the body |
| `GET` | `/api/v1/brain/share` | Bearer | `{ share: boolean, hash }` |
| `POST` | `/api/v1/brain/share` | Bearer | `{ share: true }` to enable, `{ share: false }` to disable |
| `GET` | `/api/v1/brain/:hash` | — | Public read-only brain (`username` + `content`) |

Auth header format: `Authorization: <jwt>` (no `Bearer ` prefix, matching the frontend client).

## Content model

```ts
{
  _id: ObjectId,
  title: string,
  link: string,
  type: "youtube" | "twitter" | "document" | "link" | "tag",
  pinned: boolean,
  tags: ObjectId[],
  userId: ObjectId
}
```

## Deploy to Render

1. Push this repository to GitHub.
2. **New → Blueprint** in Render and select the repo — [`render.yaml`](./render.yaml) configures the service.
   Or create a Web Service manually with build `npm install && npm run build` and start `npm start`.
3. Set `MONGODB_URI` and `JWT_PASSWORD`.
4. Allow Render in MongoDB Atlas → **Network Access** (`0.0.0.0/0`).
5. Run `npm run seed` locally once to populate demo data.

Render's free instance sleeps when idle; the first request after a pause can take ~30 seconds.

## Notes

This is a portfolio project, not a production-hardened service. It deliberately skips rate limiting, refresh tokens and request validation beyond basic checks.
