# Tidewell front desk (concept)

An assistant that answers a small business's customers using only what the owner has written. When it does not know, it says so and takes a message. The business, Tidewell Dog Grooming, is fictional.

**Live demo:** https://ai-front-desk-alpha-indol.vercel.app

![The salon page with the chat](docs/screenshots/desktop.png)

The screenshots use a stand-in for the model that returns the salon's text word for word.

## Try it

1. Ask "Are you open now?" and open the tag under the answer to see its source.
2. Ask "Do you groom cats?" and leave a message.
3. Open **Owner view**, change the hours, save, and ask again.

Every visitor gets a private copy of the salon that is deleted after a day. No account is needed.

## Stack

React, Vite, TypeScript, Tailwind CSS and Three.js; Node.js, Express and MongoDB; the Gemini API. Claude is also supported, and is used instead if a Claude key is set.

## Run it locally

Needs Node 22 and MongoDB.

```sh
npm install
cp .env.example .env   # add ANTHROPIC_API_KEY or GEMINI_API_KEY
npm run db             # MongoDB, in its own terminal (skip if already running)
npm run dev            # http://localhost:5173
```

Without a key the app runs, and the assistant offers to take a message. To see answers without a key, `npm run preview` starts a keyword stand-in on http://localhost:8787 (this needs `mongod` on your path).

| Command | What it does |
|---|---|
| `npm test` | Unit and API tests. Starts a throwaway `mongod`. No API calls. |
| `npm run eval` | Puts the written questions in `eval/questions.ts` to the real model. Costs money. |
| `npm run build` | Type-checks and builds the front end. |
| `npm start` | Serves the API and the built app. |

### Using a Gemini key instead

With `GEMINI_API_KEY` set and no Claude key, the assistant uses Gemini (`GEMINI_MODEL`). The server's answer check is the same.

A free Gemini key is for testing on your own machine. Google's [terms](https://ai.google.dev/gemini-api/terms) require a paid service for apps offered to users in the UK, Switzerland or the European Economic Area, and on the free tier Google may use and review what is sent.

## Key decisions

- **The server checks every answer** (`server/guard.ts`). The model must cite a fact. Every price must appear in a cited fact, and every other number in a cited fact, the question or the current time. Anything else becomes "I don't have that information". Unknown, greeting and off-topic replies use fixed wording, so the model's own text is never shown for them.
- **No search index.** A small business's information fits in one prompt, so all of it is sent each time, with prompt caching.
- **Limits, because the demo is public.** 12 questions a minute per address, 30 per visitor, and a daily total (`DAILY_QUESTION_CAP`). Set a spending limit in the Claude Console as well.
- **A sandbox per visitor**, so one person's edits never change another's demo.

- **The 3D tag means something.** It turns to show the source of each answer, and to a blank side when there is none. It runs in a Web Worker (`src/tag3d.worker.ts`), so it never blocks scrolling or typing. On the main thread it cut the Lighthouse performance score from 99 to 52. A flat drawing is shown first, and stays if the browser cannot do 3D. With reduced motion on, the tag keeps still.

## What is provisional

- The check catches invented figures, not figures matched to the wrong thing (the small-dog price quoted for a large dog, if both are in the cited fact), and not invented wording without numbers.
- No owner sign-in: a real client's version needs it, and the widget would then read the published information.
- Numbers written as words ("two weeks") are not checked.

## Sources

Fonts: [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) and [Figtree](https://github.com/erikdkennedy/figtree), SIL Open Font Licence, self-hosted via Fontsource. Icons: [Lucide](https://lucide.dev), ISC. No photographs.
