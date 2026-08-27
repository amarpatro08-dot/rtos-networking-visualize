# MAISON ÉLAN — Objects of Desire 2026

An interactive fashion-campaign microsite: a fictional luxury house staged as a WebGL
apartment in five rooms. The visitor walks an enfilade — Le Seuil, Le Salon, La Toilette,
La Galerie, L'Objet — and discovers five objects through light, markers and camera work
rather than buttons. **An interactive fashion film that happens to be a website.**

The experience patterns (immersive opening, cinematic camera, architectural exploration,
object hotspots, editorial storytelling) are original work; nothing is copied from any
existing brand or campaign.

---

## 1 · Running it

```bash
npm install
npm run dev        # local dev server
npm run build      # production build → dist/
npm run typecheck  # strict TS audit
```

Node ≥ 18. No environment variables, no backend, no accounts.

## 2 · Architecture

```
src/
├─ App.tsx                    # phase machine + input (keys, wheel, swipe) + fallback
├─ main.tsx                   # mount
├─ index.css                  # design tokens, film grain, vignette, reduced-motion
├─ data/
│  ├─ rooms.ts                # room anchors (camera frames), enfilade geometry
│  └─ products.ts             # the five objects: copy, specs, plinth positions, focus frames
├─ lib/
│  ├─ assets.ts               # asset registry (the ONLY place paths live) + preload + signage textures
│  └─ audio.ts                # synthesized ambience (WebAudio, zero files) — off by default
├─ store/experience.ts        # Zustand: phase, room, focus, overlays, quality, reduced-motion
├─ three/
│  ├─ Scene.tsx               # lights, fog, reflective floor, procedural env map, dust
│  ├─ CameraRig.tsx           # GSAP camera proxy: dollies, focus frames, parallax, breathing
│  ├─ Architecture.tsx        # bays, arches, light shafts, window glows, product spots
│  ├─ InteractiveObject.tsx   # hover/focus choreography + quiet markers (no visible UI)
│  ├─ Objects.tsx             # plinths, bag sculptures, furniture, curtains, wall typography
│  ├─ materials.ts            # one art-directed material palette for the whole house
│  └─ rooms/                  # Entrance · LivingRoom · DressingRoom · Gallery · FinalRoom
└─ components/
   ├─ Experience.tsx          # Canvas, DPR/quality gating
   └─ ui/                     # LoadingScreen · Intro · Navigation(+menu) · ProductPanel
                              # Collection · Campaign · Finale · Cursor
```

**Note on stack:** the brief specified Next.js; this workspace's build pipeline is fixed to
Vite + React + TS, so the identical component architecture is delivered through `App.tsx`
as the route root. Everything else — R3F, drei, GSAP, Framer Motion, Zustand, Tailwind —
is as specified.

### State model (Zustand)

`phase` (loading → intro → explore) · `currentRoom` · `focusId` · `overlay`
(menu / collection / campaign / finale) · `visited[]` · `pointer` parallax ·
`quality` (high/medium/low) · `reducedMotion` · `audioOn` · `transition` (letterbox trigger).

## 3 · The camera system

One GSAP-driven proxy (`position` + `lookAt`), never the camera directly:

- **Establishing dolly** — 4.4 s push-in from behind the façade on first entry.
- **Room anchors** — each room defines `{ pos, target }`; transitions are 2.5 s `power3.inOut`.
- **Product focus frames** — every object defines its own cinematic frame in `products.ts`.
- **Breathing + pointer parallax** — damped while a panel owns the frame; removed under reduced motion.
- **Letterbox bars** — a blink of black sells each room change as a cut.

Input: mouse wheel / trackpad (debounced, one room per gesture), ← → keys, number keys 1–5,
touch swipe on mobile, clickable room rail. `Escape` unwinds focus → menu → overlay.

## 4 · Interactive objects

Discoverable without UI: a slow-turning octahedron marker in a brass ring. Hover → the
sculpture leans in 4.5 %, the marker brightens, the editorial cursor answers with the
object's numeral and name, a soft tick plays (if ambience is on). Click → camera focus +
product panel. Markers are `meshBasicMaterial`, `toneMapped: false` — they read as
interface, not geometry.

## 5 · Assets

All paths live in **`src/lib/assets.ts`** — nowhere else. Swap any plate by editing one
table entry. Campaign plates and editorial stills are AI-generated originals; signage
typography is drawn to `CanvasTexture` at runtime (no font files in the 3D pipeline).

## 6 · Performance

| | HIGH | MEDIUM | LOW |
|---|---|---|---|
| pixel ratio | 1–2 | 1–1.5 | 1 |
| shadows (product spots) | 512² maps | off | off |
| reflective floor | 1024 blur | 512 blur | plain material |
| dust particles | 200 × 2 fields | 100 × 2 | none |
| antialiasing | on | on | off |

Quality is auto-detected (pointer type, core count) and every animation path checks
`reducedMotion`. Film grain and vignette are **CSS compositing**, not GPU post passes.
Single bundle ≈ 380 KB gzipped (three.js dominates); split per-room chunks if the house grows.

## 7 · Responsive behaviour

- **Desktop** — full enfilade, wheel walking, editorial cursor, pointer parallax.
- **Tablet** — simplified camera gain, room rail hidden behind the bottom caption, swipe enabled.
- **Mobile** — wider FOV (52° vs 42°), LOW/MEDIUM quality tier, swipe navigation,
  bottom-sheet product panel (`w-full sm:w-[440px]`), touch hint copy. The cursor
  yields to the native pointer on coarse devices.

## 8 · Accessibility

- Semantic dialogs (`role="dialog"`, `aria-modal`) for panel, menu, finale.
- `aria-current` room rail, labelled sound toggle with `aria-pressed`, visible `:focus-visible` brass outlines.
- Full product data in an `sr-only` paragraph — the panel never hides information from a screen reader.
- `prefers-reduced-motion`: camera cuts instead of dollies, grain/kenburns/curtains stilled,
  sequences shortened. The editorial cursor steps aside on coarse pointers and reduced motion.
- Keyboard: arrows/1–5 walk rooms, Enter activates, Escape unwinds.
- WebGL failure → static editorial fallback with the collection and campaign intact.

## 9 · Audio

Fully synthesized (brown-noise room tone + detuned sine drone + two-note room swells).
**Off by default**; enabled only by explicit toggle, which also serves as the required
user gesture for `AudioContext.resume()`.

## 10 · Deployment

Static output. `npm run build` → upload `dist/` anywhere (Vercel, Netlify, S3, nginx).
No server routes, no API keys. Add a `Content-Security-Policy` allowing the image CDN
if you harden headers.

## 11 · Known limits & next moves

- Plates are remote CDN URLs (this sandbox cannot persist binary assets); the registry
  makes self-hosting a one-line-per-asset change.
- Furniture is art-directed primitives by design — a Draco-compressed GLB set would slot
  into the same room files without touching camera, data or UI.
- The collection film uses pointer-drag scrubbing; Lenis was evaluated and dropped —
  there is no page scroll to smooth, only camera dollies.

*Original fiction. Maison Élan, its objects and its campaign exist only here.*
