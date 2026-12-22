# Phase 1: research

Checked on 22 December 2026. **Fact** = read in a source or measured on the data. **Hypothesis** = my inference, not yet tested with users. No interviews were done.

## Constraints from AI Connect

- Free answers: 3 per visitor per site in 24 hours, with a site key, SDK 0.1.25 or later. They use free models whose providers may train on the questions. **Fact** ([docs](https://tensorpass.app/docs/quickstart/site-key))
- Automated browsers get no free answers, so the first three questions must be tried by hand. **Fact** (same page)
- TensorPass already shows use cases for a shop, a travel site, a publisher and a restaurant. The project avoids all four. **Fact** ([llms.txt](https://tensorpass.app/llms.txt))
- npm version of `@tensorpass/aiconnect` and `@tensorpass/aiconnect-react`: 0.1.26. **Fact**

## Eight problems considered

| # | Sector | Problem | Evidence found | Verdict |
|---|---|---|---|---|
| 1 | Amateur and school theatre | Fit a play to the actors you have | Strong | **Finalist** |
| 2 | Repair and waste | Decide if a broken object is worth taking to a repair event | Strong | **Finalist** |
| 3 | Amateur astronomy | Choose what to observe tonight with your gear and your sky | Medium | **Finalist** |
| 4 | Gardening | Choose native plants for a difficult spot | Medium: [Virginia's finder](https://www.dcr.virginia.gov/natural-heritage/native-plants-finder) takes one choice per field, and [Wildflower.org](https://w.wildflower.org/expert/show.php?id=6727) has a "Clay Soil" option that cannot be selected | Out: data is regional, and the result is a catalogue with advice, close to the official demo |
| 5 | Education | Find museum objects for a lesson | Medium: [Cambridge museums](https://www.museums.cam.ac.uk/blog/?p=7423) describe teachers short of time who need material tied to topics | Out: again a catalogue with advice |
| 6 | Local democracy | Understand what a council decided | Medium: [2025 paper](https://journals.flvc.org/civic/en/article/download/138710/143930/274908), [Cleveland residents](https://www.thelandcle.org/stories/cleveland-residents-want-more-information-and-sooner-about-local-government-meetings) | Out: no single dataset, one parser per council, little visual material |
| 7 | Type design | Choose an open font by technical needs | Weak: no user discussion found | Out: evidence missing, and filters would cover most of it |
| 8 | Accessible transport | Plan step-free journeys | Strong: [Transport for All](https://www.transportforall.org.uk/news/inaccessible-inaccurate-unavailable-how-poor-travel-information-and-planning-tools-are-preventing-disabled-people-from-getting-around/) | Out: invites sensitive data, and an error can strand someone |

Restaurants, menus and bookings were excluded from the start.

---

## Finalist 1: casting a Shakespeare play with the actors you have

**User.** A director of an amateur company or a school drama teacher, with a fixed group and no budget.

**Problem statement.** A volunteer director needs to know whether a play works with the people who turned up, and who plays what, because one actor can take two roles only if they never share the stage, and checking that by hand means going through every scene.

### Evidence

- A director at a very small all-boys school asks for a Shakespeare play with about 7 roles at most; replies list doublings by hand. **Fact** ([Educational Theatre Association forum](https://community.schooltheatre.org/discussion/small-cast-shakespeare))
- Theatrefolk describes the work of keeping character tracks and costume changes straight when actors are fewer than parts. **Fact** ([Theatrefolk](https://theatrefolk.com/blog/casting-challenge-not-enough-actors))
- A community theatre columnist reports about ten women auditioning for every one or two men. One person's experience, not a statistic. **Fact** ([OnStage Blog](https://www.onstageblog.com/columns/2017/12/4/dear-community-theaters-play-to-your-strengths-and-produce-female-driven-material))
- Rule used by scholars: roles can be doubled only between characters who never meet. **Fact** ([study of Marston](https://extra.shu.ac.uk/emls/02-2/kahamars.html))

### Three questions, and why search fails

1. "I have 11 actors, 7 of them women, and two can't learn many lines. Can we do Twelfth Night?" The answer is an assignment, not a list of results.
2. "Who could also play Antonio without a costume change in the next scene?" It depends on who is in the scenes before and after.
3. "One actor dropped out two weeks before opening. Who can absorb the Captain and the Priest with the fewest new lines?" It starts from the current cast and asks for the smallest change.

### Data, opened and tested

- [DraCor Shakespeare corpus](https://dracor.org/shake): 37 plays from Folger, licence **CC BY-NC 3.0** (non-commercial). Each play gives characters, sex, words, speeches and speakers per scene. Entrances and exits name the characters. **Fact**
- Test on all 37 plays: a simple algorithm finds a valid doubling in every one. In 34 it equals the theoretical minimum for whole scenes. Examples: Twelfth Night 14 actors for 18 speaking roles, Macbeth 11 for 45, Two Gentlemen of Verona 9 for 17. **Fact** (own calculation)
- Fallback: [PlayShakespeare XML](https://github.com/severdia/PlayShakespeare.com-XML), GFDL 1.3, commercial use allowed. Twelfth Night was opened: it lists characters per scene and has separate tags for stage actions. **Fact**

### Alternatives

| Alternative | What it does | What is missing |
|---|---|---|
| [Folger character breakouts](https://www.folger.edu/explore/shakespeare-in-performance/character-breakouts-for-shakespeare-reading-groups/) | PDF tables for 13 plays, each for one group size from 7 to 10 | Your number, your actors, the other 24 plays |
| [Queen's Men doubling charts](https://thequeensmen.ca/performance-research/doubling/) | Spreadsheets for 3 plays of the period | Static, and not Shakespeare |
| Gamboa, [Shakespeare's Double Plays](https://www.cambridge.org/core/books/shakespeares-double-plays/3EF02E16206FEC81E51F8986B0E5915B) | Scholarly book with speculative charts | Not a tool |

Three searches found no interactive tool that computes a doubling. This does not prove that none exists.

### Risks

- **Main:** whole-scene minimums are cautious. Folger lists Hamlet for 9 readers, my test needs 14. The site must work on entrances and exits within a scene, and say when a change is tight.
- A Midsummer Night's Dream was not solved to the minimum by the simple algorithm (19 found, floor 16). It needs a better one.
- Some roles are groups ("Lords, Attendants"), and silent roles need a rule.
- CC BY-NC: the site must stay free and without advertising.
- Questions may contain actors' names: the interface should use "Actor 1", "Actor 2".

---

## Finalist 2: is this broken thing worth taking to a repair event?

**User.** Someone with a broken household object, before throwing it away or going to a repair café.

**Problem statement.** A person with a broken appliance needs to know what happened to similar objects, because they cannot judge the chances of a repair and replacing it looks like the safe choice.

### Evidence

- 29% of people surveyed by Consumer NZ did not know how to get an appliance repaired. **Fact** ([Consumer NZ](https://consumer.org.nz/articles/consumers-struggling-with-hard-to-fix-appliances))
- 43% of the people in a 2024 US survey replaced a large appliance because it seemed too old to be worth repairing. **Fact** ([Consumer Reports](https://innovation.consumerreports.org/cost-considerations-drive-consumer-repair-decisions/))

### Three questions, and why search fails

1. "My Dyson cuts out after ten seconds, it's six years old. Is it worth taking in?" The fault is described in free text, in several languages in the data.
2. "I can carry one thing: a dead radio or a kettle that leaks?" It compares two groups of records.
3. "What usually stops people from fixing a coffee machine that trips the power?" It summarises notes and barriers.

### Data, opened and tested

- [Open Repair Alliance](https://github.com/openrepair/data), **CC BY-SA 4.0**, release of October 2026 with events up to 31 July 2026. The electrical file has 416,282 records: 226,733 fixed, 72,504 repairable, 104,321 end of life, 12,724 unknown. **Fact**
- 285,394 records have a problem description longer than 15 characters; 139,210 have a year of manufacture. **Fact**
- Example: 4,706 Dyson vacuums. 256 descriptions match suction, pulsating or cutting out in English; 153 of these were fixed. **Fact**

### Alternatives

| Alternative | What it does | What is missing |
|---|---|---|
| [iFixit FixBot](https://9to5mac.com/2025/12/09/ifixit-launches-fixbot-ai-repair-helper-with-free-and-paid-versions/) | AI that guides a repair, free and paid versions | It guides the repair; showing outcomes of real attempts is not described |
| [Open Repair Alliance insights](https://openrepair.org/open-data/insights/) | Reports by category | No answer on your own object |

### Risks

- **Main:** safety. The site must give outcomes only, never repair steps, for objects on mains power.
- People at repair events are not a random sample, so a rate is not a personal probability.
- FixBot is well known, so the project can look like a copy.
- Notes are short, uneven and multilingual.

---

## Finalist 3: what to observe tonight, with your gear and your sky

**User.** A beginner with binoculars or a small telescope, in a city or a suburb.

**Problem statement.** A beginner needs a short list of objects they can really see tonight, because the usual lists ignore the building in front, the city light and the instrument.

### Evidence

- A new telescope owner describes frustration in choosing targets because trees and houses block them. Replies note that Stellarium shows everything but not what is best. **Fact** ([Physics Forums, 2020](https://www.physicsforums.com/threads/backyard-astronomers-how-do-you-decide-what-to-look-at.987220))
- Guides warn that faint objects frustrate beginners under light pollution. **Fact** ([Cosgrove's Cosmos](https://cosgrovescosmos.com/resources/start-here-beginner-astronomy))

### Three questions, and why search fails

1. "10x50 binoculars, balcony facing south-east in Turin, I have an hour before ten. What do I look at, and in what order?" It combines time, direction and instrument.
2. "I've seen the Pleiades and Orion. What is the next step, a bit harder?" It depends on experience.
3. "My daughter is seven and gets bored quickly. Three things that look like something." The criterion is not a data field.

### Data, opened

- [OpenNGC](https://github.com/mattiaverga/OpenNGC), **CC BY-SA 4.0**: 13,970 rows, 107 with a Messier number, 247 with visual magnitude 8 or brighter. **Fact**
- [HYG 4.1](https://github.com/astronexus/HYG-Database), **CC BY-SA 4.0**: star catalogue, downloaded and used for the design screens. **Fact**
- Planets and the Moon are computed with [Astronomy Engine](https://www.npmjs.com/package/astronomy-engine), MIT. **Fact**

### Alternatives

| Alternative | What it does | What is missing |
|---|---|---|
| [Star AI](https://prori.ai/products/star-ai--49d03618-83e4-47f6-9e35-a23f697bfeff) | Phone app, listed in November 2026, with a chat that answers "what can I see tonight?" | Its listing does not mention instrument or obstacles |
| [Stellarium](https://stellarium.org/) | Complete sky map | Shows everything, does not choose |
| [Telescopius](https://telescopius.com/) | Planning for astrophotography | Page could not be read automatically: features to check by hand |

### Risks

- **Main:** crowded field, with chat already present in at least one competitor.
- Weather and light pollution need more data.
- An evaluator who opens the site by day cannot check the answer.

---

## Comparison (my judgement, 1 to 5)

| Criterion | Theatre | Repair | Sky |
|---|---|---|---|
| Chat is really needed | 5 | 4 | 4 |
| Few alternatives | 5 | 3 | 2 |
| Data ready | 4 | 5 | 3 |
| Works with a weak model | 5 | 3 | 4 |
| Low harm if wrong | 5 | 3 | 5 |
| Recognisable interface | 5 | 3 | 5 |
| Understood in a minute | 4 | 5 | 5 |
| **Total** | **33** | **26** | **28** |

**Recommendation: theatre.** The tool computes the hard part and the model only turns a sentence into constraints and explains the result. The answer can redraw the chart on the page, so chat and interface work on the same object.

## Not verified

- Demand from real directors: no interviews.
- Pages that refused automated reading: PlayShakespeare forum, PIRG. iFixit's own FixBot page returned no text.
- Several sources were read through search summaries, not in full: Consumer NZ, Consumer Reports, Cambridge, Transport for All, the gardening tools, Cleveland, the 2025 paper, Cosgrove's Cosmos, the Marston study, the Gamboa book and 9to5Mac. To be opened before quoting them on the site.

---

## Addendum: the sky project was chosen

Second look at the competitors, after the choice. **Setting a custom horizon already exists**, so it is not the difference.

| Tool | Platform | How buildings are entered | Text or chat input on its page |
|---|---|---|---|
| [Night Crazy](https://www.nightcrazy.com/) | Web | Height for 8 compass points, drawing, phone sensors | Not mentioned |
| [AstraView](https://astraview.app/) | iOS | AR tracing, drawing, presets | Not mentioned |
| [Observer Pro](http://observer.pro/) | iOS | Measured with the phone | Not mentioned |
| [Astrovisibility](https://github.com/cosmicPickle/astrovisibility) | Android | Panorama photo and painted mask | Not mentioned |
| [Telescopius](https://apps.apple.com/us/app/telescopius/id6479415751) | Web and iOS | Custom horizon according to a search result; not stated on the App Store page | Not mentioned |

Night Crazy is the closest: it is on the web, and it accounts for telescope and light pollution. What remains open is a view described in words, and a short plan with the reasons for a beginner. "Not mentioned" does not prove that a feature is missing.
