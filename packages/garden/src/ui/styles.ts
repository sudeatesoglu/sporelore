/**
 * The look of everything on top of the garden. It lives in one style sheet so
 * that the card can change its place by the size of the garden (a container
 * query), which inline styles cannot do. Every name starts with "sl-" so the
 * page around the garden keeps its own.
 *
 * Headings and names are set like a field guide, in Fraunces when the page
 * offers it. Labels and controls stay in the plain type of the device, which
 * reads best when small.
 */
export const STYLES = `
.sl-frame {
  container-type: inline-size;
  --sl-serif: 'Fraunces Variable', 'Iowan Old Style', Palatino, Georgia, serif;
  --sl-sans: system-ui, -apple-system, 'Segoe UI', sans-serif;
}
.sl-panel, .sl-button {
  background: var(--sl-back);
  color: var(--sl-text);
  font: 1rem/1.45 var(--sl-sans);
}
.sl-panel {
  border-radius: 18px;
  box-shadow: 0 1px 0 #ffffff14 inset, 0 10px 30px #0000003d;
}
.sl-panel h2 {
  margin: 0;
  font: 600 1.4rem/1.2 var(--sl-serif);
  letter-spacing: -.01em;
  overflow-wrap: anywhere;
}
.sl-panel ul { margin: .4rem 0 0; padding: 0; list-style: none; }
.sl-panel p { margin: 0; }
.sl-eyebrow {
  margin: 0 0 .35rem;
  font: 650 .72rem/1.2 var(--sl-sans);
  letter-spacing: .12em;
  text-transform: uppercase;
}
.sl-button {
  min-height: 44px; padding: 0 18px; border: 0; border-radius: 22px;
  font-weight: 600; cursor: pointer;
  box-shadow: 0 4px 14px #0000002e;
}
.sl-button[aria-pressed=true], .sl-button[aria-expanded=true] {
  background: var(--sl-text); color: var(--sl-back);
}
.sl-frame :focus-visible { outline: 3px solid var(--sl-text); outline-offset: 2px; }
.sl-tools { position: absolute; top: 16px; right: 16px; display: flex; gap: 8px; }
.sl-card, .sl-key {
  position: absolute; top: 76px; max-height: calc(100% - 92px); overflow: auto;
  box-sizing: border-box; padding: 20px 24px 24px;
}
.sl-card { right: 16px; width: min(380px, calc(100% - 32px)); }
.sl-card .sl-copy { display: block; margin-top: 1rem; }
.sl-notice {
  position: absolute; left: 50%; top: 76px; transform: translateX(-50%);
  margin: 0; padding: 12px 18px; max-width: calc(100% - 32px); box-sizing: border-box;
}
.sl-key { left: 16px; width: min(330px, calc(100% - 32px)); }

.sl-card .sl-close {
  float: right; margin: -10px -14px 0 8px; min-width: 44px; padding: 0;
  font-size: 1.5rem; font-weight: 400; background: transparent; color: inherit;
  box-shadow: none;
}
.sl-card .sl-species {
  margin-top: 1rem; padding-top: .9rem;
  border-top: 1px solid color-mix(in srgb, currentColor 22%, transparent);
  font: 600 1.08rem/1.3 var(--sl-serif);
}
.sl-card .sl-species i { display: block; font-weight: 400; }
.sl-card .sl-note { margin-top: .3rem; font: italic 400 .98rem/1.45 var(--sl-serif); }
.sl-card .sl-facts {
  display: grid; grid-template-columns: max-content 1fr; gap: .4rem 1rem;
  margin: 1rem 0 0; padding-top: .9rem;
  border-top: 1px solid color-mix(in srgb, currentColor 22%, transparent);
}
.sl-card .sl-facts dt {
  padding-top: .2rem;
  font: 650 .72rem/1.2 var(--sl-sans); letter-spacing: .12em; text-transform: uppercase;
}
.sl-card .sl-facts dd { margin: 0; }
.sl-card section { margin-top: 1.1rem; }
.sl-card .sl-related {
  min-height: 44px; padding: .35rem 0; border: 0; background: none; color: inherit;
  font: 500 1rem/1.35 var(--sl-serif); text-align: left; text-decoration: underline;
  text-decoration-thickness: 1px; text-underline-offset: .2em; cursor: pointer;
}
.sl-card .sl-open {
  display: inline-flex; align-items: center; min-height: 44px; margin-top: 1.1rem;
  padding: 0 18px; border-radius: 22px;
  background: var(--sl-text); color: var(--sl-back);
  font-weight: 600; text-decoration: none;
}

.sl-key { width: min(290px, calc(100% - 32px)); padding: 14px 10px 10px; }
.sl-key .sl-eyebrow { margin: 0 12px .5rem; }
.sl-key ul { margin: 0; }
.sl-kind, .sl-all {
  display: flex; align-items: center; gap: 10px; width: 100%; min-height: 52px;
  padding: 4px 12px 4px 6px; border: 0; border-radius: 12px;
  background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer;
}
.sl-kind:hover { background: color-mix(in srgb, currentColor 8%, transparent); }
.sl-kind[aria-pressed=true] { background: var(--sl-text); color: var(--sl-back); }
.sl-picture { flex: none; width: 64px; height: 32px; }
.sl-picture canvas { display: block; width: 100%; height: 100%; }
.sl-name { flex: 1; font: 600 1rem/1.2 var(--sl-serif); }
.sl-name small { display: block; font: italic 400 .85rem/1.3 var(--sl-serif); }
.sl-count { font: 650 .8rem/1 var(--sl-sans); letter-spacing: .06em; }
.sl-all {
  justify-content: center; min-height: 44px; margin-top: 4px;
  font-weight: 600; text-decoration: underline; text-underline-offset: .2em;
}
.sl-all[hidden] { display: none; }

.sl-list {
  position: absolute; top: 76px; left: 16px; max-height: calc(100% - 92px); overflow: auto;
  box-sizing: border-box; width: min(360px, calc(100% - 32px)); padding: 16px 10px 10px;
}
.sl-list h2 { margin: 0 12px .5rem; }
.sl-list summary {
  display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 0 12px;
  border-radius: 12px; cursor: pointer;
}
.sl-list summary:hover, .sl-work:hover {
  background: color-mix(in srgb, currentColor 8%, transparent);
}
.sl-list ol { margin: 0 0 .5rem; padding: 0; list-style: none; }
.sl-work {
  display: block; width: 100%; padding: 8px 12px 8px 24px; border: 0; border-radius: 12px;
  background: transparent; color: inherit; font: 500 1rem/1.35 var(--sl-serif);
  text-align: left; text-decoration: none; overflow-wrap: anywhere; cursor: pointer;
}
.sl-work small {
  display: block; font: 650 .68rem/1.4 var(--sl-sans); letter-spacing: .1em;
  text-transform: uppercase;
}
.sl-list .sl-island {
  display: inline-block; margin: 0 0 .3rem 24px; padding: 6px 0; color: inherit;
  font-weight: 600; text-underline-offset: .2em;
}
.sl-list button.sl-island {
  border: 0; background: none; font: inherit; font-weight: 600;
  text-decoration: underline; cursor: pointer;
}
.sl-search { margin: 0 12px .5rem; }
.sl-search input {
  box-sizing: border-box; width: 100%; min-height: 44px; padding: 0 14px;
  border: 1px solid color-mix(in srgb, currentColor 35%, transparent); border-radius: 22px;
  background: transparent; color: inherit; font: inherit;
}
.sl-search input::placeholder { color: inherit; opacity: .6; }
.sl-filters { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.sl-filter {
  min-height: 36px; padding: 0 14px; border: 1px solid color-mix(in srgb, currentColor 35%, transparent);
  border-radius: 18px; background: transparent; color: inherit;
  font: 600 .85rem/1 var(--sl-sans); cursor: pointer;
}
.sl-filter[aria-pressed=true] { background: var(--sl-text); color: var(--sl-back); }
.sl-found { margin: 0 12px .5rem; font-size: .9rem; }
.sl-found:empty { display: none; }
.sl-results .sl-work { padding-left: 12px; }
.sl-results .sl-named { border-bottom: 1px solid color-mix(in srgb, currentColor 20%, transparent); }
.sl-list details[hidden], .sl-results[hidden] { display: none; }
.sl-list.sl-flat {
  position: static; max-height: none; width: auto; max-width: 720px;
  margin: 0 auto 2rem; box-shadow: none;
}
.sl-frame > p { max-width: 720px; margin: 0 auto !important; box-sizing: border-box; }

.sl-time {
  position: absolute; left: 50%; bottom: 16px; transform: translateX(-50%);
  display: grid; grid-template-columns: auto 1fr; align-items: center; gap: .1rem 14px;
  box-sizing: border-box; width: min(560px, calc(100% - 32px)); padding: 10px 18px 10px 10px;
}
.sl-time .sl-play {
  grid-row: span 2; min-width: 96px; padding: 0 14px; box-shadow: none;
  background: var(--sl-text); color: var(--sl-back);
}
.sl-time input { width: 100%; min-height: 28px; margin: 0; accent-color: var(--sl-text); }
.sl-time .sl-when {
  display: flex; justify-content: space-between; align-items: baseline; gap: .75rem;
  white-space: nowrap;
  font: 500 .95rem/1.2 var(--sl-serif);
}
.sl-time .sl-when span + span {
  font: 650 .72rem/1.2 var(--sl-sans); letter-spacing: .12em; text-transform: uppercase;
}

.sl-hint {
  position: absolute; left: 50%; bottom: 100px; transform: translateX(-50%);
  margin: 0; padding: 8px 16px; border-radius: 18px; white-space: nowrap;
  font-size: .9rem; pointer-events: none;
}
@container (max-width: 699px) { .sl-hint { white-space: normal; width: max-content; max-width: calc(100% - 32px); text-align: center; } }

/*
 * Below this width the timeline reaches under the panels at the sides, which
 * then end above it: 76px of buttons on top, 96px of timeline below.
 */
@container (max-width: 1351px) {
  .sl-card, .sl-key, .sl-list { max-height: calc(100% - 172px); }
}

/* On a phone the card is a sheet at the bottom, and the picture slides up. */
@container (max-width: 699px) {
  .sl-card {
    top: auto; bottom: 0; left: 0; right: 0; width: auto; max-height: 45%;
    border-radius: 18px 18px 0 0;
  }
}
`;
