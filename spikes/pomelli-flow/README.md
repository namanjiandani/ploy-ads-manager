# Campaign flow prototype

Throwaway click-through of the new flow (stage 4 of the Pomelli work). Sample
data, simulated waits, no model calls. Not imported by the app and not part of its build.

```bash
cd spikes/pomelli-flow && python3 -m http.server 4173 --bind 127.0.0.1
```

Then open http://127.0.0.1:4173. The dark bar at the bottom belongs to the
prototype: it speeds up the waits and switches between the options we were
deciding on (confirming early, and changing the brand).

- **Real:** the pictures come from the image spike (`spikes/image-gen`), drawn
  without text from Loopy's product photos. The headline and button are HTML.
- **Hand-picked:** the 16 pictures are ones that left clean room for a
  headline. Many in that spike didn't.
- **Faked:** the ideas and copy were written by hand, a colour filter stands in
  for a redrawn picture, and the pace of the first 12 ads is an assumption
  (first at 45 s, then one every 3.5 s).
