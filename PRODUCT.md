# Tidewell front desk

Concept project. An assistant that answers a dog grooming salon's customers from the salon's own information. The shared rules are in `../PRODUCT.md`.

## Users

- A salon owner who wants fewer repeat phone calls, and no invented answers.
- A dog owner on a phone, asking about price, hours or whether their dog can come.

## Demo moment

Edit the opening hours, ask again, and the answer changes. Ask something unknown and it takes a message.

## Rules that must hold

- The customer only sees the model's own words after the server has checked them.
- Money is stored as whole minor units.
- Contact details are asked for only to reply, and are deleted with the demo session.

## Left out

Voice, WhatsApp, taking bookings, owner sign-in.

## Design

Deep teal `#0f4c4a`, warm off-white `#fbf7f0`, tomato `#bd3a25` for focus and errors. Bricolage Grotesque for headings, Figtree for text. Each answer carries a dog-tag label naming its source. The same tag, in brass and enamel, is the loader, the 3D object in the hero, and the thing that turns to show the source.
