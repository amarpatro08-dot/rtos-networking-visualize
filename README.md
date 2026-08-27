# MAISON ÉLAN — Objects of Desire 2026

An interactive fashion-campaign microsite: a cinematic walk through five rooms of a
fictional maison, where the collection is discovered *in situ* — objects under private
light, a dolly camera, editorial storytelling, and a minimal interface.

Built as an experience study inspired by immersive luxury-fashion campaign sites, with
an entirely original identity, copy, palette, and art direction.

## Experience map

1. **Loading** — typography-first, asset progress as a hairline, no spinner.
2. **Intro** — title sequence rises out of black, dissolves into the house.
3. **The enfilade** — five bays (Le Seuil → Le Salon → La Toilette → La Galerie → L'Objet)
   connected by stone portals; camera dollies between room anchors.
4. **Discovery** — each product is a floating-marker hotspot: hover leans the object in,
   click dollies the camera to its private frame and slides the product panel in.
5. **Overlays** — Campaign (editorial essay with parallax), Collection (horizontal walk),
   Menu (About/Contact), Finale (auto-staged in room V).

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Vite + React 18 + TypeScript |
| 3D | three.js + @react-three/fiber v8 + drei v9 |
| Motion | GSAP (camera timelines) + Framer Motion (DOM choreography) |
| State | Zustand |
| Styling | Tailwind CSS v4 (CSS-first theme) |
| Audio | WebAudio-synthesised ambience (no files, off by default) |
| Type | Cormorant Garamond (display serif) + Jost (sans) |

## Architecture

```
src/
  data/        products.ts · rooms.ts          (content + camera frames)
  lib/         assets.ts (single asset registry, preload, canvas typography)
               audio.ts  (drone + air, gesture-gated)
  store/       experience.ts (phase, room, focus, overlays, quality, a11y)
  three/       materials.ts · Objects.tsx · Architecture.tsx · InteractiveObject.tsx
               rooms/ Entrance · LivingRoom · DressingRoom · Gallery · FinalRoom
               Scene.tsx · CameraRig.tsx
  components/  Experience.tsx (Canvas)
               ui/ LoadingScreen · Intro · Navigation · Cursor · ProductPanel
                   Campaign · Collection · Finale
  App.tsx      composition, keyboard/touch, letterbox, grain, WebGL fallback
```

Key decisions:

- **One asset registry** (`lib/assets.ts`) — no path is hardcoded in a component;
  swapping the campaign means editing one object.
- **Camera as data** — every room anchor and product focus frame lives in `data/`,
  tweened by a single GSAP-driven rig (`three/CameraRig.tsx`).
- **No postprocessing composer** — film grain, vignette and letterbox are DOM/CSS;
  reflections come from one `MeshReflectorMaterial`; "bloom" is emissive + fog.
  Cheaper, and it never reads as a game.
- **Typography in-scene** via `CanvasTexture` — zero font fetches for 3D text.

## Performance

Quality is detected (cores + pointer) and selectable in three modes:

| | HIGH | MEDIUM | LOW |
| --- | --- | --- | --- |
| Pixel ratio | ≤ 2 | ≤ 1.5 | 1 |
| Shadows | PCF soft | off | off |
| Reflector floor | 1024 | 512 | standard material |
| Dust particles | 400 | 200 | 0 |
| Antialiasing | on | on | off |

Additionally: fog-bounded draw distance, `raycast` disabled on glass/shafts,
raycast-free markers, texture preloading with progress, capped DPR, no dynamic
allocation in the render loop.

## Accessibility

- Full keyboard model: `←/→` walk rooms, `1–5` jump, `Esc` unwinds focus → menu → overlay.
- All overlays are `role="dialog"` + `aria-modal`; product details have `sr-only` summaries;
  every control has an accessible name; visible brass focus rings.
- `prefers-reduced-motion`: camera tweens collapse to ~0.25 s, parallax, dust, ken-burns,
  grain and letterbox are disabled, and the custom cursor yields to the native one.
- Audio is strictly opt-in; the AudioContext is created inside the toggle gesture.

## Responsive behaviour

- **Desktop** — full enfilade, pointer parallax, custom labelled cursor, side room rail.
- **Tablet** — simplified camera (rail + taps), wider FOV.
- **Mobile** — dedicated model, not a shrink: swipe walks rooms, tap discovers objects,
  product panel becomes a full-width sheet, quality auto-drops, particle/shadow budgets shrink.

## Run it

```bash
npm install
npm run dev        # local dev
npm run build      # production build → dist/
```

Deploy `dist/` to any static host (Netlify, Vercel, S3, Pages). No server, no env vars.

## Asset replacement

All imagery lives in `lib/assets.ts` (`ASSETS.products`, `ASSETS.editorial`). To re-skin:
drop files in `public/assets/images/…`, point the registry at them — components, 3D frames
(`useTexture`) and overlays all read through the registry.

## Honesty notes

- Maison Élan is fictional; prices, addresses and contact are invented for the campaign.
- The reference site informed interaction patterns only — identity, layout, copy,
  palette and animation are original.
