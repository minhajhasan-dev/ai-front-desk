# Deploying

One Node service and a MongoDB database.

1. **Database.** Create a free MongoDB Atlas cluster and copy its connection string, with `/front-desk` as the database name.
2. **API key.** Create a key in the Claude Console and set a monthly spending limit there first.
3. **Service.** Deploy this repository as a Node web service. Build: `npm ci && npm run build`. Start: `npm start`. Check that your host's plan has room for another service. The build needs dev dependencies installed.
4. **Settings** (environment variables):
   - `MONGODB_URI`, `ANTHROPIC_API_KEY` (as secrets)
   - `TRUST_PROXY=1`
   - `DAILY_QUESTION_CAP=300`
5. **After the first deploy.** Run `npm run eval` locally with the same key. In `index.html`, change `og:image` to the full `https://…/social.png` address and redeploy. Add the live link to `README.md` and `../PROJECTS.md`. Test on a real phone.
