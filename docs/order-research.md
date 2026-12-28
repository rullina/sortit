# Order research and decisions

Scope: personal Sortit. Household experience, forum reports, tutorial descriptions and chapter markers inform these defaults. No controlled efficacy claim, full video review, appliance telemetry or electrical installation advice. Skip any step that conflicts with equipment instructions. The session lengths are design choices.

## After a move

[FlyLady's unpacking discussion](https://flylady.ru/fly/viewtopic.php?p=1934429) starts by distributing boxes to rooms and keeping walkways clear. [A mixed-box moving discussion](https://www.reddit.com/r/AutisticAdults/comments/1j1a8o7/) describes limited energy, room-by-room work and numbering boxes. [A second discussion](https://www.reddit.com/r/declutter/comments/1vsdzr6/moved_to_a_bigger_apartment_tips_for_decluttering/) warns that getting everything behind closed doors can hide unresolved decisions.

Sortit offers a single pending item and a 2, 10 or 30 minute goal. Assigning a permanent location writes only item.edit.home. A physical move still needs a report. Skip active trip bag contents, loans with a person, owned-by-others items, uncertain sightings, attachments, retired items and existing homes. Mixed boxes can use existing list intake. Evaluate by counting unresolved homes at the end of the session and checking whether three retrieved items match their last recorded location.

## Cables

[Homelab labeling approaches](https://www.reddit.com/r/homelab/comments/hbf3m9/) contrast purpose labels with stable IDs and a separate lookup. [DeskCableManagement](https://www.reddit.com/r/DeskCableManagement/comments/1w1pezg/) discusses grouping by purpose, reusable ties and the difficulty of changing a single consolidated route. The [desk video description](https://www.youtube.com/watch?v=oJBKE_LMTfk) lists cable labels and fastening examples, including a final overview at 09:07. It includes affiliate links. The [network labeling video](https://www.youtube.com/watch?v=UYgPtCNhoG4) covers labeling network drops.

Sortit suggests the first unused short cable number. The user can append it to the name explicitly, inspect the existing connections view, then print both ends using the existing PDF sheet. Detect duplicate short codes including Latin K versus Cyrillic К and flag grouped items. Number approval does not prove labels are attached. Reserve codes of archived cables. Reprint destination text after changing connections. No claim that a route is safe or a device disconnected. Evaluate by identifying both ends of one cable without unplugging anything.

## Laundry

[FlyLady on sorting ahead of laundry day](https://flylady.ru/fly/viewtopic.php?p=1930539) separates sorting from operating the machine. [Reddit on worn clothes](https://www.reddit.com/r/declutter/comments/14qh9fe/) describes a separate limited space for rewear. [The no-fold video description](https://www.youtube.com/watch?v=cOe7Cigxv4M) reports clean clothes piling up; [another video's chapters](https://www.youtube.com/watch?v=oj-Qw9ikou0) cover baskets at 02:09 and selective folding at 08:40. These accounts suggest separating washing, drying and putting away. They do not determine cycle times or fabric care.

Select only items in this load. A grouped item enters as one card, retaining an existing partial count. The selectable clothes list uses the app's wearable filter. The existing wear-state projection tracks one state per card. The Order view reads a drying flag on wash events. Other views can still group washing and drying together. Check time is editable before starting. The reminder is in-app in Order, recomputed from a stored timestamp roughly every 20 seconds while visible. Explicit unloading clears it. Marking dry writes no sightings. Opening another load cannot complete this one. No push or machine command is sent.

## Future automation

[Home Assistant users report repeated alerts after a quick reload](https://community.home-assistant.io/t/washer-alert-works-too-well-please-help-make-it-smarter/388616) and [missing a brief door opening](https://community.home-assistant.io/t/wash-done-notification-with-nag/642142). [Timer documentation](https://www.home-assistant.io/integrations/timer/) warns that expiry during downtime does not replay timer.finished at startup. Future work should persist cycle ID, expected end and acknowledged unload time, reconcile on startup, and deduplicate per load. Treat a sensor event as a prompt to confirm. Do not infer clean, dry, location or safe remote operation from power changes.

## Verification

Run node --test web/views/order-actions.test.js. Synthetic in-memory browser checks covered assigning a home, adding a number, opening the cable print preview, selecting a load, reloading, unloading and confirming dry. No production item writes, real appliance or print hardware tests.
