import { createSystem, defaultConfig, defineConfig } from "@chakra-ui/react";

const customConfig = defineConfig({
  theme: {
    tokens: {
      fonts: {
        heading: { value: "var(--font-host-grotesk), -apple-system, BlinkMacSystemFont, sans-serif" },
        body: { value: "var(--font-host-grotesk), -apple-system, BlinkMacSystemFont, sans-serif" },
        mono: { value: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace" },
      },
      colors: {
        brand: {
          50: { value: "#F5F3FF" },
          100: { value: "#EDE9FE" },
          200: { value: "#DDD6FE" },
          300: { value: "#C4B5FD" },
          400: { value: "#A78BFA" },
          500: { value: "#7C3AED" },
          600: { value: "#6D28D9" },
          700: { value: "#5B21B6" },
          800: { value: "#4C1D95" },
          900: { value: "#2E1065" },
        },
      },
    },
    semanticTokens: {
      colors: {
        "bg.canvas": { value: "#F8F9FB" },
        "bg.surface": { value: "#FFFFFF" },
        "bg.subtle": { value: "#F1F3F6" },
        "border.subtle": { value: "#E5E7EB" },
        "border.muted": { value: "#D1D5DB" },
        "text.primary": { value: "#111827" },
        "text.secondary": { value: "#4B5563" },
        "text.muted": { value: "#6B7280" },
        "accent.solid": { value: "{colors.brand.600}" },
        "accent.hover": { value: "{colors.brand.700}" },
        "accent.subtle": { value: "{colors.brand.50}" },
      },
    },
  },
});

export const system = createSystem(defaultConfig, customConfig);
