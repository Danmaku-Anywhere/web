# AGENTS.md

## Conventions

- Standalone components only, no NgModules
- `input()`/`output()` functions, not decorators
- Signals and `computed()` for state
- `ChangeDetectionStrategy.OnPush` always
- Native control flow (`@if`, `@for`, `@switch`), not structural directives
- `injectQuery`/`injectMutation` from TanStack Query
- `inject()`, not constructor injection
- Reactive forms, not template-driven
- `class`/`style` bindings, not `ngClass`/`ngStyle`
- `providedIn: 'root'` for singleton services
- UI building blocks live in `src/app/shared/ui`, built on the Angular CDK and Tailwind. There is no component library; add only what a call site needs.
- Icons are Material Symbols: `<da-mat-icon icon="...">`, or a symbol name in `daButton`'s `icon`. `svg[daIcon]` holds the few SVG glyphs the controls draw themselves.
- A Material Symbol's ink is only about 60 to 80 percent of its font size. To make one look bigger without moving the layout, scale it (`class="scale-140"`) instead of raising the font size. `daButton` icons are already scaled by 1.4.

## Traps

- Tests run on Vitest + jsdom (`pnpm test`). Specs import from `vitest`, not Jasmine.
- Build with `pnpm build`, not `pnpm -r build`. The recursive form skips the root app and builds only the packages.
- `@danmaku-anywhere/danmaku-model` and `@danmaku-anywhere/extension-protocol` come from npm and are built in the `Danmaku-Anywhere/danmaku-anywhere` monorepo. Change them there first.
- Do not `vi.mock` npm packages in specs. The Angular test builder bundles specs, so a package mock that passes locally fails in CI once another spec imports the same package. Inject the dependency through an `InjectionToken` factory instead, as `ARTPLAYER_FACTORY` in `video.service.ts` and `FFMPEG_FACTORY` in `ffmpeg.service.ts` do.
- Installed extensions can be older or newer than this app, so the extension protocol must tolerate version skew.

- `<da-tab>` and other `select`-projected children must be the single root of their `@for` or `@if`. Nesting `@if` inside `@for` drops them into the default slot.

## Rules

- pnpm only, never npm or yarn.
- PR titles: `(app) <description> [DA-123]`.
- Comments only for what the code cannot say: a hidden constraint, a trap, a workaround. No narration, history or defensive argument.
- No em dashes (U+2014) in code, comments or docs.
