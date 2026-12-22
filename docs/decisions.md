# Decisions

| Date | Decision | Reason |
|---|---|---|
| 2026-12-22 | Project lives in `tensorpass-project/` | Folder created for it |
| 2026-12-22 | Avoid shops, travel, publishers and restaurants | TensorPass already shows them as use cases |
| 2026-12-22 | `impeccable` replaces `frontend-design` in phase 3 | `frontend-design` is not installed |
| 2026-12-22 | Finalists: theatre, repair, sky | See `research.md` |
| 2026-12-22 | Raw datasets stay out of the project until the choice | The repair file alone is 80 MB |
| 2026-12-22 | **Project chosen by Edoardo: the sky** | The recommendation was theatre |
| 2026-12-22 | The difference is the view described in words and the short plan, not the custom horizon | At least four tools already offer a custom horizon |
| 2026-12-22 | Working name: Between Roofs | Says what the site is about. Availability not checked |
| 2026-12-22 | The page fills the fields that the model leaves out of a tool call | Follow-up questions work with weak models too |
| 2026-12-22 | The plan is drawn from the tool result, never from the model's text | A model cannot change a time |
| 2026-12-22 | HYG 4.1 instead of 4.4 | The 4.4 file did not download; same licence |
| 2026-12-22 | No telescope photos: each object shows its real star field at 10x50 width | A photo promises what binoculars do not show |
| 2026-12-22 | Red screen in both directions | The page is used outside, in the dark |
| 2026-12-22 | Skipped the random direction step and PRODUCT.md of `impeccable` | The request asks for two directions born from the content, and `brief.md` holds the product facts |
| 2026-12-22 | **Direction chosen by Edoardo: A, Facades** | The interface is the building |
| 2026-12-22 | Five roofs instead of one height | A street is not flat, and the sides decide what enters |
| 2026-12-22 | A start and a duration instead of two times | No plan that ends before it starts, also past midnight |
| 2026-12-22 | `plan_night` takes a city name, not only an id | One call fewer for a weak model |
| 2026-12-22 | Own interface with `useAiChat` | The answer is the page changing, and the changes need an Undo |
| 2026-12-22 | Dark only, with a red screen | It is used at night |
| 2026-12-22 | Cities from GeoNames, 50,000 people or more | CC BY 4.0, and small enough to search in memory |
| 2026-12-22 | Every page is rendered for each request | The policy uses a nonce, which a static page cannot carry |
| 2026-12-22 | The chat starts again when the account changes | One account must not receive another's questions |
| 2026-12-22 | Deploy instructions for Vercel, **not Cloudflare, as Edoardo asked** | The code already reads the headers Vercel sets |
| 2026-12-22 | One issue draft, not two | The second point is a missing convenience, not a bug |
| 2026-12-22 | All buildings start low, and arrows above and below a number set each one, **as Edoardo asked** | Dragging the roof line is gone |
| 2026-12-22 | The arrows stay at street level | When they rose with the building, they left the pointer after two clicks |
| 2026-12-22 | The chat sits under the controls, **as Edoardo asked** | A long conversation scrolls inside its box, so the sky stays near |
| 2026-12-22 | Motion only for what moves in an evening | It shows how the gap works. No endless movement: it runs on arrival, on a change, or on Play |
| 2026-12-22 | The sky is a canvas | A few hundred stars are drawn again on every frame |
| 2026-12-22 | The example starts at dusk | The first thing a visitor sees is daylight turning into night |
| 2026-12-22 | The scene shows the chat's work: a line at the measured height, then the building lights its edge and grows | It lights only buildings the model named in the call. The estimate names none, so the line crosses the whole view |
| 2026-12-22 | A window of the plan grows into the object's page | React's own view transitions, no library. The way back opens the visitor's view, no longer the example |
| 2026-12-22 | The server sends the first plan | The browser calculated it again on arrival, about 300 ms on a slow phone |
