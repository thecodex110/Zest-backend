/**
 * Single source of truth for Zest product branding & centralized palette tokens.
 *
 * Provisional identity — trademark and domain clearance have not been
 * completed. Underlying MIT open-source notices (Arnas Donauskas) remain preserved.
 */
export const BRAND = {
  name: "Zest",
  shortName: "Z",
  tagline: "More customers. Less busywork.",
  titleTemplate: "%s — Zest",
  themeColorLight: "#F4F5F6",
  themeColorDark: "#17181A",
  yellow: "#FFD426",
  yellowHover: "#F2C313",
  softYellow: "#FFF5CC",
  silver: "#E4E7EB",
  lightGrey: "#F4F5F6",
  white: "#FFFFFF",
  primaryText: "#17181A",
  secondaryText: "#62666D",
  border: "#DADCE0",
  darkSurface: "#17181A",
} as const;

export const BRAND_NAME = BRAND.name;
