# Home lighting and voice • research backlog

No device connection or remote control is enabled. The apartment switch changes the local visualization only. Keep the default neutral, separate from the sun overlay and any experimental photography setups.

1. Map room IDs to owner-selected [Home Assistant light entities](https://www.home-assistant.io/integrations/light/). Read first through a local service. Keep credentials outside the browser, profile exports and Git. Show unknown, stale, offline, reported and simulated states separately.
2. Inspect capabilities per lamp. Test on a mock, then one approved light. [Assist](https://www.home-assistant.io/voice_control/) can resolve a room, lamp and intended action. Clarify ambiguous targets. Allow only explicit light commands to approved entities. Keep scene preview, time changes, browsing history and Undo isolated from devices.
3. Send an approved action through [service calls](https://developers.home-assistant.io/docs/api/rest/), never by modifying the reported state. Read back state, handle timeout and physical switch changes. A state report alone cannot establish room illuminance.
4. Test offline startup, interrupted action, duplicate command and manual override. Provide a disconnect switch. No generic scripts, washer control or autonomous routines.

For future daylight checks, capture geometry, sky, material measurements and calibrated references separately. Do not infer blackout performance from render brightness.
