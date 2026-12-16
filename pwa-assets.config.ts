import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// The source SVG already has a full-bleed blue background,
// so every generated icon uses it as-is (no extra padding).
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    transparent: { ...minimal2023Preset.transparent, padding: 0 },
    maskable: { ...minimal2023Preset.maskable, padding: 0 },
    apple: { ...minimal2023Preset.apple, padding: 0 },
  },
  images: ['public/icon.svg'],
});
