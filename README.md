# labl — Design labels with Vue and Tailwind CSS

![Illustration of a Vue template beside its 40 × 20 mm QR label at 300 dpi](docs/label-example.svg)

Write a Vue component, preview it in black and white, then export a PNG or print directly to a **NIIMBOT B1 Pro** over Bluetooth. Editing and rendering run in your browser. You can design and export labels without a printer.

## Get started

From the repository root, use Node.js 24 and pnpm 11.

```sh
pnpm install
pnpm dev
```

Open [localhost:5174](http://localhost:5174/). If another project uses that port, run `pnpm dev --port 5176` and open the URL printed in the terminal.

### Make your first label

Choose **40 × 20 mm** in the stock selector. Open `Labels.vue` or use **+** to create `Source.vue`, then paste the template below.

```vue
<template>
  <labl class="flex items-center p-[2mm]">
    <div class="flex-1">
      <b class="text-[18pt]">labl</b>
      <p class="text-[7pt]">Scan for source</p>
    </div>
    <QRCode
      value="https://github.com/xloc/labl"
      size="16mm"
    />
  </labl>
</template>
```

Scan the QR code to open [the labl repository](https://github.com/xloc/labl). Change `value` to your own URL and watch the code update. Click **PNG** to save a 472 × 236 pixel image. Each `<labl>` produces one label. Place multiple labels at the same level in the template. Nested labels are unsupported.

### Reuse a design

Create `Coffee.vue` with a component that accepts a name and a product code.

```vue
<script setup lang="ts">
defineProps<{ name: string; sku: string }>()
</script>

<template>
  <labl :name="name" class="flex items-center justify-between p-[2mm]">
    <strong class="text-[10pt]">{{ name }}</strong>
    <QRCode :value="sku" size="12mm" />
  </labl>
</template>
```

Create `Batch.vue` and add two instances. Local Vue components register automatically by filename.

```vue
<template>
  <Coffee name="Ethiopia" sku="E01" />
  <Coffee name="Kenya" sku="K02" />
</template>
```

Open `Batch.vue` to preview both labels. Repeat an instance for extra copies, or use `v-for` with your own data. Each preview has its own PNG download.

## Print with a B1 Pro

1. Use Chrome or Edge on localhost or HTTPS with Web Bluetooth available.
2. Match the paper settings to the loaded roll. Start with **Density 3 · Normal**.
3. Click **Connect** and choose your B1 Pro. The driver checks for model ID `4097`.
4. For a test print, select one label. **With nothing selected, Print sends every label.** Selected labels print once each in document order.

If fine lines blur, lower the density. Density changes the physical print only. If a job fails, the batch stops without retrying. Check the printer log and select the remaining labels before printing again.

A single 40 × 20 mm label was printed successfully on a B1 Pro with the original driver. Multi-label batches still need hardware verification.

## Dimensions and rotation

| Setting | How it works |
| --- | --- |
| Paper width | 20–50 mm across the print head |
| Paper height | 8–350 mm along the feed direction |
| Printable width | Up to 48 mm, centered on the paper |
| `1px` | One printer dot at 300 dpi |
| `1rem` | 16 dots, about 1.35 mm |
| `1em` | The current font size, initially 16 dots |

Use physical dimensions such as `w-[2cm]`, `p-[2mm]` and `text-[9pt]`. On 50 × 30 mm paper, the PNG includes both 1 mm margins and measures 591 × 354 pixels. Bluetooth sends the 567 printable columns, padded to whole bytes.

Use `<labl rotate="90">` to design a 20 × 40 mm layout on a 40 × 20 mm roll. The preview stays upright and swaps the rulers. Printing and PNG export rotate the layout clockwise into the feed direction. You can mix orientations in one file.

All output is monochrome, even on red and black stock. Check B-series roll compatibility before printing. Specialty presets describe outer dimensions, so allow for die cuts and gaps between rows.

## Editor reference

| Component | Example |
| --- | --- |
| Label | `<labl name="Coffee">…</labl>` |
| QR code | `<QRCode value="E01" size="12mm" />` |
| Code 128 B, printable ASCII | `<Barcode value="ABC123" width="30mm" height="8mm" />` |
| Local image | Import `logo` from `./logo.png` in `<script setup>`, then use `<Image :src="logo" width="8mm" />` |

- **Files** — Use **•••** to import, export, rename or delete files. Imports can reference local Vue, JSON, JS, TS, PNG, WebP, JPEG and GIF files. Update references after renaming.
- **Preview** — The open Vue file controls the preview. Editing a supporting file keeps the last Vue entry active. A file without a rendered `<labl>` shows an empty preview. Compilation errors keep the previous image visible but disable printing and export.
- **Completion** — Press **Ctrl+Space** in CodeMirror. The editor supports Vue script setup, Options API, scoped CSS and transpiled TypeScript. Suggestions use local syntax without full type checking.
- **Storage** — Files live in IndexedDB. Changing the hostname or port opens a separate workspace. Export your files before switching origins or clearing browser data. On first launch, labl wraps a previous HTML draft from the same origin in `Labels.vue`.
- **Execution** — Open only trusted files. Vue code runs in a sandboxed iframe without Bluetooth access, but an infinite loop can still freeze the tab. The preview is a snapshot. Remote imports, remote images and interactive previews are unsupported.

## Test and deploy

Run `pnpm typecheck` to check the TypeScript sources, Vue templates, tests and build scripts. Run `pnpm test` for offline tests. Node.js 24 runs the TypeScript tests directly.

`pnpm build` runs the type check and generates `dist/` for a static HTTPS host. After building, run `node standalone.ts` to bundle the app and the TypeScript compiler into a single `labl.html` file.

For Cloudflare Workers, [wrangler.json](wrangler.json) runs the build and serves `dist/` as static assets. Check the deployment locally with `pnpm dlx wrangler@4 deploy --dry-run`. To publish, run `pnpm dlx wrangler@4 deploy`.

## Printer references

[Printer specifications and bundled media](https://www.niimbot.com/us/products/niimbot-b1-pro-coffee-shop-label-printer) · [Feed lengths](https://www.niimbot.com/hardware/detail/HPC260128055831000001) · [B series catalogue](https://niimbots.com/collections/all-products/products/niimbot-white-label-paper-b-series) · [Community BLE protocol](https://github.com/iscarelli/niimbot-web-bluetooth/blob/main/docs/protocol-v4.md)
