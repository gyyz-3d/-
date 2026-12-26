/**
 * Site theme: Astryx Stone with the campus amber accent.
 *
 * Everything except the accent family and the large control size is inherited
 * from Stone (fonts, radius, spacing, neutrals). Rebuild after every edit; the
 * built CSS is what puts the tokens in the static HTML before hydration:
 *   bunx @astryxdesign/cli@0.7.25 theme build src/themes/site/siteTheme.ts
 */
import { defineTheme } from "@astryxdesign/core/theme";
import { stoneTheme } from "@astryxdesign/theme-stone/built";

export const colorModes = ["light", "dark"] as const;

export const siteTheme = defineTheme({
  name: "site",
  extends: stoneTheme,
  tokens: {
    // Fills: white on #b4531a is 5.0:1, #1b1b21 on #e07b39 is 5.8:1.
    "--color-accent": ["#b4531a", "#e07b39"],
    "--color-on-accent": ["#ffffff", "#1b1b21"],
    "--color-accent-muted": ["#b4531a1f", "#e07b3929"],
    // Accent text one tone deeper in light mode so it keeps 4.5:1 on the
    // Stone body (#f0f0f7: 5.0:1); dark keeps the brand tone (6.4:1 on #101018).
    "--color-text-accent": ["#a84c17", "#e07b39"],
    "--color-icon-accent": ["#b4531a", "#e07b39"],
    // The site's 44 × 44 px target contract: large controls are 44 px.
    "--size-element-lg": "44px",
  },
  components: {
    // Top-bar links keep the same 44 px target as the controls beside them.
    "top-nav-item": { base: { minHeight: "var(--size-element-lg)" } },
  },
});
