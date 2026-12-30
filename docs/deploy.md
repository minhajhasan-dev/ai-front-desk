# Deploying

Live on Vercel: https://tidewell-front-desk.vercel.app

Vercel serves the built pages from its network and runs `api/index.ts` as a function. `vercel.json` holds the routes and security headers. The headers copy what Helmet sets in `server/app.ts`, so change both together.

## To publish a change

Push to `main`. Vercel is linked to the GitHub repository and deploys each push.

## Settings on Vercel

`MONGODB_URI`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `DAILY_QUESTION_CAP` and `TRUST_PROXY=1`. After changing one, deploy again.

MongoDB Atlas must accept connections from any address, because Vercel functions have no fixed one. The function and the database are both in US East.

## On an ordinary Node host instead

Build with `npm ci && npm run build` and start with `npm start`, using the same settings. The build needs dev dependencies installed.
