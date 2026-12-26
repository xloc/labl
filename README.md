# labl

Browser-only Vue 3 and Tailwind label editor for NIIMBOT B1 Pro. Use Node 24 and pnpm 11. Run `pnpm install`, then `pnpm dev`. For static hosting run `pnpm build` and serve dist on HTTPS or localhost. Use Chrome or Edge for Bluetooth. Run `pnpm test` for offline unit tests.

## Editing labels

Open the live development URL in Chrome or Edge. The first visit on this origin wraps your previous HTML draft in a single `<labl>` in Labels.vue. Files live in IndexedDB on the current origin. The file URL, localhost and 127.0.0.1 have separate storage.

Use **+** for new files and **•••** for import, export, rename and delete. Open any Vue file to make it the active preview. Editing a supporting file keeps the last Vue entry active. Local Vue components register by filename. Use an explicit relative import to alias a component or load JSON, JS, TS and image files. No data file is required. Update references in code after renaming a file.

Example CoffeeLabel.vue

```vue
<script setup>
defineProps({ name: String, sku: String })
</script>

<template>
  <labl :name="name" class="flex items-center justify-between p-[2mm]">
    <strong class="text-[10pt]">{{ name }}</strong>
    <QRCode :value="sku" size="12mm" />
  </labl>
</template>
```

Example Labels.vue

```vue
<template>
  <CoffeeLabel name="Ethiopia" sku="E01" />
  <CoffeeLabel name="Kenya" sku="K02" />
</template>
```

- Each `<labl>` instance yields one printable bitmap. Use repeated components or v-for for more copies. Labels must not nest. With no selection the print button prints all. Checking one or more labels limits the batch to those labels in document order. A failed job stops the batch without a retry.
- A component with no `<labl>` has an empty preview. A compile failure keeps the previous image visible and blocks printing and export.
- Press Ctrl+Space in CodeMirror for completion. Vue supports script setup, Options API, scoped CSS and transpiled TypeScript. Completion uses local syntax, without a language server or full type checking.
- Barcode accepts printable ASCII in Code 128 B. Use `<Barcode value="ABC123" width="30mm" height="8mm" />`. Import a local PNG, WebP, JPEG or GIF as a module and pass it to `<Image :src="logo" width="8mm" />`.
- Vue modules run in a script-only sandboxed iframe with no Bluetooth access. Only load trusted files. A script with an infinite loop can still block the tab. Preview is a monochrome snapshot. DOM interaction, external imports and remote images are unsupported.

## Layout

- The paper width runs across the head. Height runs along the feed. Width is 20–50 mm and height is 8–350 mm. The content box is centered and capped at 48 mm. A 50 × 30 mm PNG is 591 × 354 dots with 567 printable columns. The driver pads rows on the right to whole bytes.
- 1 px is one 300 dpi dot. 1 rem is 16 dots (1.355 mm). At the root 1 em is also 16 dots. Inside a 36px title, 1 em is 36 dots. Use `text-[9pt]` for physical type sizes or `w-[2cm] p-[2mm]` for measurements. A 100% height wrapper fills the available label.
- Export includes the paper margins. Bluetooth sends only the printable bitmap. Select the loaded gap roll manually. All output is monochrome, including red/black stock. Specialty paper presets represent outer dimensions. Check die cuts and leave gaps in your layout for multi-row rolls.

## References

[Printer specifications and bundled media](https://www.niimbot.com/us/products/niimbot-b1-pro-coffee-shop-label-printer) · [Feed lengths](https://www.niimbot.com/hardware/detail/HPC260128055831000001) · [B series catalogue](https://niimbots.com/collections/all-products/products/niimbot-white-label-paper-b-series) · [Community BLE protocol](https://github.com/iscarelli/niimbot-web-bluetooth/blob/main/docs/protocol-v4.md)

B series listings need compatibility verification for the specific roll. The BLE driver checks model 4097. Test one copy at normal density before printing a batch. A single 40 × 20 mm print was confirmed on a B1 Pro with the original driver. Multi-label batches have not been verified on hardware.


Use `<labl rotate="90">` to lay out a label with swapped dimensions and print it clockwise. Unrotated labels can share the same file. The physical paper and print head margins stay fixed.

## Cloudflare Workers

Run `pnpm dlx wrangler@4 deploy --dry-run` to check the deployment locally.
Run `pnpm dlx wrangler@4 deploy` to publish. Wrangler runs `pnpm run build` and serves only `dist/` as static assets. No Worker script is required.
