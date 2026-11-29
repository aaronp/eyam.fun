---
title: Layout demo
layout: front
---

--- story
headline: Notice to readers
byline: The editor
size: brief
---
[A short notice that fills the masthead box, since this block has no slot.]

--- story
slot: hero
size: lead
kicker: Village life
headline: Walkers fill the lane for Plague Sunday
summary: The route ran from the church to the well
byline: By [Reporter name]
image: news/images/walk.svg
image-pos: wrap-left
alt: [Photo of the walkers]
---
The annual commemoration began at the church. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.

[Second paragraph.] Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore.

[Third paragraph.] Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.

--- story
slot: main
headline: Bridge repairs finish early
byline: Staff report
---
[Short story for the main column.] Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.

--- include
slot: rail
src: /notices/index.md
---
