# Brief: Between Roofs (working name)

**Facts** come from `research.md`. Points marked *hypothesis* have not been tested with users.

## Positioning

For people who are new to stargazing and watch from a city balcony or window, Between Roofs is a free web page that says what will pass through their own gap of sky tonight, and when. Tools such as Night Crazy, Telescopius and AstraView also handle a custom horizon, by drawing, compass points or phone sensors. Between Roofs takes the view in plain words, needs no install or account, and returns a short plan.

A custom horizon is **not** a novelty. The difference to prove is the input in words and the short, explained plan.

## User, problem, outcome

- **User:** a beginner with binoculars, a small telescope or no instrument, in a town or city.
- **Problem:** the usual lists assume an open, dark sky. Buildings hide half of the list, and city light and the Moon hide much of the rest.
- **Outcome:** three to five objects, in order, each with a time, a direction and a reason. The user also learns why famous objects are missing.

## Main flow

1. The page opens on an example already filled in: a balcony in Turin, facing south-east, tonight. It is useful before any input.
2. The user changes city, date, direction, instrument, or drags a roof up or down. The plan updates at once, with no AI.
3. The user opens the chat, or starts from an object ("Why not Andromeda?").
4. They write what the controls cannot hold: "fifth floor, the building across is two floors taller, my daughter is seven, we have an hour".
5. The tools compute. The skyline and the plan **on the page** change, and the changed values are listed with Undo.
6. The user takes the plan outside: a link that holds the view, and a red screen that is easier on dark-adapted eyes.

An evaluator who arrives by day can pick any date, so nothing depends on the real sky.

## Page and chat

| Page, without AI | Chat |
|---|---|
| City, date, hours, direction, instrument, roof heights | A view described in words |
| All objects that cross the gap, with times | A choice for a person: a child, an hour, "not the usual ones" |
| Detail of each object | Why something is missing, and what to change to see it |

**From page to chat.** The page keeps one *view*. When the model leaves a field out of a tool call, the page's tool source fills it from that view, so "and tomorrow?" works even with a weak model.

**From chat to page.** The result of `plan_night` carries the view it used. The page applies it, marks what changed and offers Undo.

## MCP tools

All read only, on `/api/mcp`, computed on the server from bundled data. No model does any astronomy.

| Tool | Purpose | Input | Output | Limits |
|---|---|---|---|---|
| `find_city` | Turn a place name into an id | `query` | id, name, country, time zone | 60 characters, 5 results |
| `estimate_roof` | Turn "two floors taller, 20 m away" into an angle | floors above the eye, distance in metres | degrees, assumption used (3 m a floor) | 0 to 40 floors, 3 to 500 m |
| `plan_night` | Order what is worth seeing | city id, date, from, to, facing, width, roof height, balcony ceiling, instrument, sky, `max_items`, `exclude` | ordered objects with times, direction, height, reason, id, URL; the Moon; main reasons for exclusion | dates within a year, 1 to 8 objects. In the build, hours are a start time and minutes outside |
| `check_object` | Say whether one object is visible, and what hides it | object id or name, same view | times, or the obstacle: roof, ceiling, direction, light, Moon; next good date within 60 days | 1 object |
| `get_object` | Explain one object | object id | what it looks like in that instrument, facts, source, URL | 1 object |

First three questions to get right on the free answers:

1. "I'm on the fifth floor facing south-east, and the building across is two floors taller, 20 metres away. What can I see tonight with 10x50 binoculars?"
2. "My daughter is seven and we have one hour. Pick three things that look like something."
3. "Why isn't Andromeda in my plan?"

## Data

| Source | Use | Licence |
|---|---|---|
| OpenNGC | Clusters, nebulae, galaxies | CC BY-SA 4.0 |
| HYG 4.1 | Stars | CC BY-SA 4.0 |
| d3-celestial | Constellation lines | BSD 3-Clause |
| Astronomy Engine 2.1.19 | Sun, Moon, planets, coordinates | MIT |
| City list | To choose in phase 4, licence to check | - |

"What it looks like" texts are written by hand for about 40 objects. That is the real editorial work, and it keeps the answers honest for small instruments.

## Safety and privacy

- City only, never an address. The page asks for no device location.
- Objects near the Sun are never offered, and no plan starts before sunset.

## Out of the first version

Weather, photo of the horizon, compass and AR, comets and satellites, accounts, astrophotography, other languages, a light pollution map (the user picks city, suburb or country).

## Risks

- **Crowded field.** The answer is the text input and the short plan, not the horizon.
- **Roof angles are estimates.** Times near an edge are shown as approximate.
- **Weak models may invent numbers.** The page draws the plan from the tool result, not from the model's text.
