# Between Roofs

A short plan of what you can see tonight from a city balcony or window, computed for the gap of sky between your buildings.

![The page after a question: the roof across has moved to 17 degrees and the plan has changed](docs/screenshot.png)

*A test run: the page, the tools and the times are real, the answer's words come from a scripted model.*

**Demo:** https://between-roofs.vercel.app

## The problem

A beginner with binoculars and a balcony finds lists of what to see tonight. Most assume an open, dark sky. In a city, buildings hide part of the list, and street light and the Moon hide more. The beginner goes out, looks for Andromeda, and finds a wall.

Between Roofs takes the view first. You raise five buildings until they match what you see, and the page lists what crosses the gap, in order, with a time and a direction. It also says why the famous objects are missing.

This works with no AI. Other tools handle a custom horizon too: Night Crazy, Telescopius and AstraView among them. What this one adds is the view in words and the short plan. The research is in [docs/research.md](docs/research.md). It has not been tested with users.

## Why there is a chat

The controls need degrees. People know floors:

> I'm on the fifth floor facing south-east, and the building across is two floors taller, 20 metres away. What can I see tonight?

The chat turns that into a roof at 17 degrees, moves the roof on the page, and lists what changed with an Undo. It also takes requests that no filter holds: "My daughter is seven and we have one hour." The answer runs on the visitor's own AI account through [AI Connect](https://github.com/tensorpass/aiconnect), so the site has no model key and no inference bill.

## How it works

```mermaid
flowchart LR
  V[View: city, night, roofs] --> P[Page]
  P -- fills the fields the model left out --> T[Tool source in the browser]
  M[Visitor's AI, through AI Connect] <--> T
  T <--> S["/api/mcp"]
  S --> E[Astronomy engine]
  P --> E
  T -- plan from the tool result --> P
```

One `View` object is shared by the page, the link and the tools. The same engine runs in the browser and on the server, so a plan made by the chat and one made by the controls agree.

| Tool | What it does |
|---|---|
| `plan_night` | Orders what can be seen, with times. The page applies its result |
| `check_object` | Says if one object is visible, what hides it, and the next date |
| `estimate_roof` | Turns floors and metres into degrees |
| `get_object` | Says what an object looks like by eye, in binoculars, in a small telescope |
| `find_city` | Finds a city id |

All are read only, over public data, with bounded inputs, a 16 KB body and 60 requests a minute for each address.

## Choices worth a look

- **The page fills what the model omits.** Small models forget context. [`lib/ai/viewTools.ts`](lib/ai/viewTools.ts) completes each call from the page, so "and tomorrow?" keeps the roofs and the telescope.
- **The plan is never drawn from the model's words.** It comes from the tool result. A model can phrase a time wrongly in its answer, but it cannot change the plan on the page.
- **Own interface, not a module.** The chat uses `useAiChat`, because the answer is the page changing. Every state is drawn at `/dev/chat-states` in development.
- **One line says who answers and who pays**, and it changes with the account.
- **No photos of nebulae.** Each window shows the real star field at the width of 10×50 binoculars. A photo would promise what binoculars do not show.
- **Only what moves at night moves.** The sky turns, daylight goes, the neighbours' windows light up and go dark, and each object's window is lit while it is in your gap. "Play the evening" runs it all. When the chat measures a roof, a line shows the height and the building you spoke of grows to it. A window of the plan grows into the object's page. With reduced motion set in the system, the page changes without animation.
- **A red screen**, because the page is used outside in the dark.

The full log is in [docs/decisions.md](docs/decisions.md), and what slowed me down in the SDK is in [docs/sdk-notes.md](docs/sdk-notes.md).

## Run it

Node.js 22 or later.

```bash
npm install
npm run dev
```

It works with no configuration. Copy `.env.example` to `.env.local` to add a site key, which gives visitors three free answers a day.

| Command | What it does |
|---|---|
| `npm test` | Tests the astronomy and the plan |
| `npm run test:chat` | Drives the chat in Chrome with a scripted wallet. Needs the site on port 3111, or set `BASE` |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm run data` | Downloads the sources again and rebuilds `data/` |

What was checked, and what was not, is in [docs/verification.md](docs/verification.md). Deploy steps are in [docs/deploy.md](docs/deploy.md).

## Limits

- Roof heights are estimates, so a time near a roof can be off by several minutes.
- It does not know the weather, trees, or a street lamp in front of you.
- 51 objects, all for beginners. Cities of 50,000 people or more. English page.
- The rate limit counts in memory, so each server instance counts alone.

## Data

HYG 4.1, OpenNGC, d3-celestial, GeoNames and Astronomy Engine. Licences and changes are in [data/LICENSES.md](data/LICENSES.md).
