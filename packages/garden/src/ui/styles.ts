/**
 * The look of everything on top of the garden. It lives in one style sheet so
 * that the card can change its place by the size of the garden (a container
 * query), which inline styles cannot do. Every name starts with "sl-" so the
 * page around the garden keeps its own.
 */
export const STYLES = `
.sl-frame { container-type: inline-size; }
.sl-panel, .sl-button {
  background: var(--sl-back);
  color: var(--sl-text);
  font: 1rem/1.45 system-ui, sans-serif;
}
.sl-panel { border-radius: 16px; box-shadow: 0 4px 24px #0003; }
.sl-panel h2 { margin: 0; font-size: 1.15rem; line-height: 1.3; overflow-wrap: anywhere; }
.sl-panel h3 { margin: 1rem 0 .25rem; font-size: .9rem; }
.sl-panel ul { margin: .5rem 0 0; padding: 0; list-style: none; }
.sl-panel p { margin: .5rem 0 0; }
.sl-button {
  min-height: 44px; padding: 0 18px; border: 0; border-radius: 22px;
  font-weight: 600; cursor: pointer;
}
.sl-button[aria-pressed=true], .sl-button[aria-expanded=true] {
  background: var(--sl-text); color: var(--sl-back);
}
.sl-frame :focus-visible { outline: 3px solid var(--sl-text); outline-offset: 2px; }
.sl-tools { position: absolute; top: 16px; right: 16px; display: flex; gap: 8px; }
.sl-card, .sl-key {
  position: absolute; top: 76px; max-height: calc(100% - 92px); overflow: auto;
  box-sizing: border-box; padding: 18px 22px 22px;
}
.sl-card { right: 16px; width: min(360px, calc(100% - 32px)); }
.sl-key { left: 16px; width: min(320px, calc(100% - 32px)); }
.sl-card .sl-close {
  float: right; margin: -8px -12px 0 8px; min-width: 44px; padding: 0;
  font-size: 1.4rem; background: transparent; color: inherit;
}
.sl-card .sl-species i { display: block; }
.sl-card .sl-facts li + li { margin-top: .15rem; }
.sl-card .sl-related {
  min-height: 44px; padding: .4rem 0; border: 0; background: none; color: inherit;
  font: inherit; text-align: left; text-decoration: underline; cursor: pointer;
}
.sl-card a { display: inline-block; margin-top: 1rem; color: inherit; font-weight: 600; }
.sl-key li + li { margin-top: .4rem; }
.sl-key .sl-button {
  display: flex; align-items: center; justify-content: space-between; width: 100%;
  text-align: left;
}
.sl-key small { display: block; padding: .15rem 18px 0; }
/* On a phone the card is a sheet at the bottom, and the picture slides up. */
@container (max-width: 699px) {
  .sl-card {
    top: auto; bottom: 0; left: 0; right: 0; width: auto; max-height: 45%;
    border-radius: 16px 16px 0 0;
  }
}
`;
