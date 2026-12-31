"use strict";
const choices = [
  {
    "name": "Cabinet light",
    "question": "How much of the room should stay visible?",
    "options": [
      [
        "Lantern",
        "The amber cabinet stands clear of a dusk wall. The black mat nearly disappears into the floor."
      ],
      [
        "Atelier",
        "The brighter floor reveals the boards and drawers. The curtain competes with the cabinet outline."
      ]
    ],
    "views": [
      [
        "Cabinet only",
        "Site prototypes",
        "The latest report names Cabinet 01. Both designs now pull back and remove the camera head, its ring and its label.",
        [
          "lantern-coarse",
          "atelier-coarse"
        ],
        "The cabinet is outlined. No shelf or item marker is selected."
      ],
      [
        "Shelf known",
        "Site prototypes",
        "Before the update, the camera head was last seen on Shelf 03. Look for the red top and the ring below the camera.",
        [
          "lantern-exact",
          "atelier-exact"
        ],
        "A red-topped camera head sits on the shelf below a camera and lens.",
        [
          "The darker wood helps the ring stand out around the small base.",
          "The shelf grain is easier to see, but the pale ring nearly blends into the wood."
        ]
      ]
    ],
    "proposal": "Retest Lantern first.",
    "reason": "All three reviewers preferred its focus on the cabinet in these 1440 Г— 900 stills.",
    "trade": "Why keep Atelier?",
    "reverse": "It preserves more detail near the floor. Favor Atelier if the cabinet edge or a needed object disappears in Lantern at 1366 Г— 768.",
    "caveat": "The shelf is unknown after the update. Both Details panels still list Shelf 03 without clearly identifying it as the usual place.",
    "notes": [
      [
        "What changed",
        "The original site left a floating label over an empty shelf. Both scene revisions remove it when a report names only the cabinet. This is a correctness requirement for either look. A conflicting sighting or missed search needs its own test."
      ],
      [
        "What the reviews cover",
        "Synthetic G01 location update in Chrome 160.0.8195.44, SwiftShader, 1440 Г— 900, reduced motion, zero shadow samples. The panel reviewed this transition only. A later 1366 Г— 768 engine simulation lacks the selection light and outline, so it cannot settle this comparison."
      ],
      [
        "Before adopting either look",
        "Repeat the change in grayscale and by keyboard, including a screen reader, reload and a flat view. Restore the exact marker only when a shelf is confirmed again. The camera head must still need its own check on both trip legs."
      ]
    ],
    "revisions": [
      [
        "Site base",
        "b02ad84e156ed08c2378ecfe03654754c925d2fa"
      ],
      [
        "Lantern",
        "2155444f6d7597b64202627a297b8b1f1c65eeb1"
      ],
      [
        "Atelier",
        "a8bdf0a89f7164e886495ecb103857dd2569ac53"
      ]
    ]
  },
  {
    "name": "Trip lighting",
    "question": "Should the route or the desk stand out?",
    "options": [
      [
        "Lantern",
        "Darker flooring gives the yellow dashes more contrast at the turn from stop 1 toward stop 2."
      ],
      [
        "Practical",
        "The brighter desk draws out the keyboard and shelf edges. The hall floor also brightens under the dotted line."
      ]
    ],
    "views": [
      [
        "Trip route",
        "Site prototypes",
        "Start in the hall at 1 and follow the dashes toward 2. Then look across to the desk by the studio windows at 3.",
        [
          "lantern-trip-work-1366",
          "practical-trip-work-1366"
        ],
        "Four numbered stops and a dotted route through the apartment."
      ],
      [
        "Home",
        "Site prototypes",
        "All six rooms receive the same light setting at home. Compare what stands out without a route.",
        [
          "lantern-overview-1366",
          "practical-overview-1366"
        ],
        "An overhead view of the six-room apartment with room labels.",
        [
          "The quieter desk keeps the rug and window lights visible.",
          "Warmer light draws the eye toward the desk and cabinet even without a route."
        ]
      ],
      [
        "Studio test",
        "Artificial light",
        "The test forced the studio to 1.15 and every other room to 0.16. The sidebar dots stayed fixed. The site did not assign a new task.",
        [
          "lantern-one-room-light-test",
          "practical-one-room-light-test"
        ],
        "A controlled light comparison between the studio at left and bathroom at right.",
        [
          "The pale bathroom still looks brighter than the studio in the sampled area.",
          "The studio overtakes the bathroom, mainly because the bathroom dims."
        ]
      ]
    ],
    "proposal": "Favor the route on trips.",
    "reason": "Keep Lantern for the next route test. The first turn is easier to trace against its darker hall floor.",
    "trade": "Why try Practical?",
    "reverse": "Its desk is easier to inspect. Try a darker hall with that desk light. Keep it only if the route stays clear and the light follows the task.",
    "caveat": "The three route reviews split. One preferred Lantern, one Practical and one found the route equally clear.",
    "notes": [
      [
        "Which frames match",
        "The site rendered the same sample trip and home at 1366 Г— 768. The home view set all six rooms to 0.92. The artificial test used 1440 Г— 900 with the same camera for both versions. Chrome 160.0.8195.44, SwiftShader, reduced motion and zero shadow samples."
      ],
      [
        "What made the studio stand out",
        "On a 0вЂ“255 brightness scale, the artificial test gave Lantern 58.3 in the studio and 72.0 in the bathroom. Practical gave 70.0 and 56.6. At home Practical read 71.2 and 90.2. These are sampled screen values including walls and furniture. The engine trial uses a different sample area."
      ],
      [
        "What could reverse the preference",
        "Compare one genuine outstanding task with none at a fixed camera. The brighter desk must quiet down when work ends. An editor change interrupted the full-quality dim test in Practical. Comparing different viewport sizes cannot verify lamp rollback. The complete 3D journey on that revision remains open."
      ]
    ],
    "revisions": [
      [
        "Site base",
        "b02ad84e156ed08c2378ecfe03654754c925d2fa"
      ],
      [
        "Lantern",
        "2155444f6d7597b64202627a297b8b1f1c65eeb1"
      ],
      [
        "Practical",
        "dddc1dd0053436b0d5e60d281d9281895ea519bc"
      ]
    ]
  },
  {
    "name": "Home screen",
    "question": "What should lead the home screen?",
    "wide": true,
    "options": [
      [
        "Focus",
        "Three things to check sit beside the apartment. The camera, microphone receiver and detachable head get their own lines."
      ],
      [
        "Hush",
        "One green sidebar puts the trip and room list together. It leaves the apartment open, with less space devoted to individual items."
      ],
      [
        "Transit",
        "A bright ticket makes the 18:00 departure and 0 of 12 confirmations hard to miss. A separate room grid occupies the upper left."
      ]
    ],
    "views": [
      [
        "Trip panels",
        "First impressions",
        "Details from 1366 px. Focus comes from an earlier build with different lighting and capture settings. Open any panel to see its whole screen.",
        [
          "focus-1366",
          "hush-1366",
          "transit-1366"
        ],
        "Departure panel for the sample interview trip.",
        null,
        "card"
      ],
      [
        "1366 px",
        "First impressions",
        "Twelve things still need checking. Focus uses a different build, lighting and capture setup. Compare what each layout puts first.",
        [
          "focus-1366",
          "hush-1366",
          "transit-1366"
        ],
        "A six-room apartment beside a trip with 12 outstanding checks."
      ],
      [
        "1280 px",
        "First impressions",
        "At 1280 × 760, compare the room list with the packing action. Focus uses an earlier build, different lighting and a separate capture setup.",
        [
          "focus-1280",
          "hush-1280",
          "transit-1280"
        ],
        "A compact desktop view with the trip due in 90 minutes."
      ],
      [
        "1440 px",
        "First impressions",
        "At 1440 × 900, compare what stays close to the apartment. Focus uses an earlier build, different lighting and a separate capture setup.",
        [
          "focus-1440",
          "hush-1440",
          "transit-1440"
        ],
        "The wider desktop view of the apartment and upcoming trip."
      ]
    ],
    "proposal": "Try the Focus layout first.",
    "reason": "Seeing three named items immediately gives the packing list a clear starting point.",
    "trade": "What could change that?",
    "reverse": "Hush gives the room the most attention. Transit makes the deadline clearest. Favor one of those if the item list distracts from the main task.",
    "caveat": "Appearance only. Focus still needs a verified camera fix, accurate cues when a location is uncertain, and independent product review.",
    "notes": [
      [
        "What matches",
        "All three show a sample interview trip with 164 records and 12 open checks. The screenshots use desktop Chrome 160 on an RTX 3060 with reduced motion and a 1× pixel ratio. The framing reflects each layout. The enlarged panels use identical crop coordinates on the three original 1366 × 768 images."
      ],
      [
        "What differs",
        "Focus 95cea37 used Lantern lighting and 28 samples in an earlier capture. Hush c1e050d and Transit d4c9ee4 used eight samples in a separate preview. These images support first impressions of the layout. They cannot establish faster search, successful packing or the behavior of later revisions."
      ],
      [
        "Before using this layout",
        "Check a day without a trip, then a departure with an unresolved part. Test that a canceled drag restores the camera and controls. A disputed location must never get an exact marker or count as packing proof. This is a visual shortlist, with no inferred jury vote."
      ]
    ],
    "revisions": [
      [
        "Site base",
        "b02ad84e156ed08c2378ecfe03654754c925d2fa"
      ],
      [
        "Focus В· earlier capture",
        "95cea37f21e8ef8d2f818849449d0babbc3b8eb8"
      ],
      [
        "Focus В· Lantern lighting",
        "2155444f6d7597b64202627a297b8b1f1c65eeb1"
      ],
      [
        "Hush",
        "c1e050d6e4222bc371912c11725198388ce33dcf"
      ],
      [
        "Transit",
        "d4c9ee40d4629d81a1e4cc428b5aa76220f8a755"
      ]
    ]
  },
  {
    "name": "3D engine",
    "question": "Is a switch worth it?",
    "options": [
      [
        "Three.js",
        "The dark surround keeps attention on the apartment. Blue reflections separate the fridge from its shadow."
      ],
      [
        "Babylon.js",
        "The studio warms more strongly in this setup. The purple surround is brighter and the fridge looks nearly black."
      ]
    ],
    "views": [
      [
        "One task",
        "Six rooms В· Simulation",
        "The same Lantern apartment, with one simulated studio task. Look for the warm rug at left, then switch to No tasks.",
        [
          "apartment-overview",
          "apartment-overview"
        ],
        "A six-room apartment at dusk with the studio lit."
      ],
      [
        "No tasks",
        "Six rooms В· Simulation",
        "All six rooms are now set to 0.16. The rug cools in both panes. The floor lamp still glows, so the lamp alone cannot tell you whether work remains.",
        [
          "apartment-zero",
          "apartment-zero"
        ],
        "The studio rug is dimmer, but the lamp still glows.",
        [
          "The rug darkens against the blue windows. The floor lamp remains visible.",
          "The strong pool of light recedes. The purple surround remains bright."
        ]
      ],
      [
        "Shelf",
        "Six rooms В· Simulation",
        "The G01 label marks the detachable camera head. Both panes identified it at the marked point. Look at the metal below the label.",
        [
          "apartment-exact",
          "apartment-exact"
        ],
        "The G01 head is marked on Shelf 03.",
        [
          "Blue reflections reveal the curve of the ball head. The shelf shadow has a softer edge.",
          "The head is nearly black and the shelf shadow has visible steps. The label and silhouette remain clear."
        ]
      ],
      [
        "Cabinet",
        "Six rooms В· Simulation",
        "Only Cabinet 01 is known. Both views drop the old point. This experiment omits the cabinet outline and selection light seen in the site prototypes.",
        [
          "apartment-coarse",
          "apartment-coarse"
        ],
        "A wider cabinet with no marker on the previous shelf.",
        [
          "The cleared shelf is visible. Clicking the old position identified the cabinet.",
          "The camera matches the left pane and the old position also returned the cabinet."
        ]
      ],
      [
        "Lamp on",
        "Earlier studio В· Simulation",
        "A smaller, separate scene tested a desk lamp and a transparent pocket. The bright zipper competes with the tiny camera head.",
        [
          "three-lamp-on",
          "babylon-lamp-on"
        ],
        "A lit desk with a green backpack and clear front pocket.",
        [
          "Strong shadows leave the head dim behind the clear panel.",
          "Brighter fill makes the pocket lining easier to see. It also brightens the wall."
        ]
      ],
      [
        "Lamp off",
        "Earlier studio В· Simulation",
        "Only the desk lamp changes in this pair. The brighter studio walls here and the darker apartment metals above come from different material and lighting choices.",
        [
          "three-lamp-off",
          "babylon-lamp-off"
        ],
        "The desk with its lamp off.",
        [
          "The desk fades into the room. The front pocket is still distinct.",
          "The room stays brighter even with the lamp off. That does not predict how metal will look in the apartment."
        ]
      ],
      [
        "Fixed room",
        "Earlier lab В· Fixed colors",
        "In 64 runs across four engines, all tied at 13.3 ms per frame on this simplified scene. The colors were baked in. This test could not compare lighting.",
        [
          "01-three-room",
          "01-babylon-room"
        ],
        "A simplified room with fixed colors and no live shadows.",
        [
          "The first of 16 Three.js runs used the same colors and geometry as the other engines.",
          "The older Babylon 7.54.3 produced identical pixels here. The later scenes used 9.40.0."
        ]
      ]
    ],
    "proposal": "Keep Three.js for now.",
    "reason": "The apartment and bag already use it. This version keeps more detail in metal reflections and stays closer to the original evening view.",
    "trade": "Why keep Babylon in play?",
    "reverse": "Its editing tools could replace custom code. Give it another trial if both viewers get simpler or it preserves a draft that Three.js still loses after repairs.",
    "caveat": "Only the owner can authorize a switch. These comparisons establish neither a product speed advantage nor equal rendering quality.",
    "notes": [
      [
        "Six rooms В· Closest comparison",
        "Both panes use the same synthetic Lantern snapshot, geometry and recorded camera. Each pane here is a 686 Г— 686 region of one 1440 Г— 900 capture. Open the original for both engines, controls and footer. All three independent reviewers found both builds suitable for visual comparison. Speed, reliability and integration remained unscored."
      ],
      [
        "Six rooms В· Why they look different",
        "Three uses prefiltered reflections. This Babylon setup estimates ambient light instead. Shadow filtering and color processing differ too. The same framing does not isolate an engine effect. Studio brightness rose 21.74 and 26.13 points respectively on a 0вЂ“255 scale across 1,470 samples. Sky and moon also rose 2.27%. The software-rendered test used Chrome 160.0.8195.44 and SwiftShader."
      ],
      [
        "Six rooms В· Picking limits",
        "Selecting the head from either pane identified it in both. A cabinet-only report removed the pin and hit. A new exact report restored the pin. Separate CPU checks found 142 disagreements at 3,580 exact vertices. In 116 of those disagreements the engines returned different named objects. Those selected edge cases cannot estimate user error. A click never proves a location or packing status. The snapshot has no trip log, bag planning, free movement or editing."
      ],
      [
        "Earlier studio В· Different test",
        "The smaller room used an RTX 3060 and a 960 Г— 600 buffer. Both builds passed 52 WebGL checks and nine with graphics blocked. A new canvas retained a pending return in the replay. Neither build saved an edit. The studio disabled a Babylon storage probe. The apartment uses an in-memory wrapper. The stock package removed a seeded test key in a separate simulation."
      ],
      [
        "Earlier lab В· What the tie means",
        "Three.js, Babylon.js, PlayCanvas and OGL drew a simplified room using fixed colors and an unlit shader. In each of two blocks of eight runs per engine, the median of run medians was 13.3 ms and the median of run 95th percentiles was 13.5 ms. Shared load and frame pacing limit the result. First accepted input remains unmeasured."
      ],
      [
        "Product correction В· Separate evidence",
        "A separate Three.js site revision preserved a completed cabinet move after simulated graphics loss. All seven candidate checks passed, including save, cancel, Escape and flat startup. The original site could save an empty move. The repair covers released drags only. A separate simulation still found problems canceling a held drag. The integrated room and bag need their own checks."
      ],
      [
        "When to reconsider",
        "Match the reflections and selection light first. A replacement must keep accurate picks, trip checks, offline and keyboard use, and recovery in both viewers. A room-only swap still ships Three.js for the bag. Count adapters, builds and tests before claiming simpler maintenance. Keep the existing engine unless a trial shows a concrete gain and the owner approves."
      ]
    ],
    "revisions": [
      [
        "Lantern source",
        "2155444f6d7597b64202627a297b8b1f1c65eeb1"
      ],
      [
        "Apartment export",
        "7d5080418fda590e44b7f9c788347bc04c59d7f3"
      ],
      [
        "Runtime",
        "89ee37c58514ecd7bee24fe954a5da3a60467728"
      ],
      [
        "Paired viewer",
        "71c22deb98eb6b219959c35b909ca373ee34cd32"
      ],
      [
        "Three.js 0.160.1 В· six rooms",
        "3d69e809cae0a40b6ef39129c6b64b1c566886f9"
      ],
      [
        "Babylon.js 9.40.0 В· six rooms",
        "eecc77d42949f2b983d59ae06d1daa1eaf31d27d"
      ],
      [
        "Site repair В· separate test",
        "d4c3848e26b17c5627be468063aaf58fd6504935"
      ],
      [
        "Three.js 0.160.1 В· studio",
        "15f3251c995a921d1ea7c5f68af15384f291c987"
      ],
      [
        "Babylon.js 9.40.0 В· studio",
        "0c712a8ca32ad88ec11d53ad8f3199fffee68070"
      ],
      [
        "Three.js 0.160.1 В· fixed",
        "1d5b9f0077b69efcc2cf54fb6a5545b41200017e"
      ],
      [
        "Babylon.js 7.54.3 В· fixed",
        "02586c917e9f8cfa1482f69627e831e2d69cd8e7"
      ],
      [
        "Earlier studio host",
        "b342886d1be585209f72a68f27045e0c094ff07f"
      ]
    ]
  }
];
