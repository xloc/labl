export type StockItem = [width: number, height: number, type: string];

export const collections: { title: string; url: string; items: StockItem[] }[] = [
  {
    title: "B1 Pro · NIIMBOT",
    url: "https://www.niimbot.com/us/products/niimbot-b1-pro-coffee-shop-label-printer",
    items: [
      [50, 30, "White"],
      [50, 70, "White"],
      [34, 34, "Colorful"],
      [50, 30, "Red & black"],
      [50, 80, "Red & black"],
    ],
  },
  {
    title: "B series · Check roll compatibility",
    url: "https://niimbots.com/collections/all-products/products/niimbot-white-label-paper-b-series",
    items: [
      [31, 31, "Round"],
      [40, 20, "White"],
      [40, 30, "White"],
      [40, 70, "White"],
      [50, 15, "Two rows"],
      [50, 25, "Freezer"],
      [50, 50, "Round"],
      [50, 80, "White"],
      [50, 170, "File folder"],
    ],
  },
];
export const name = ([w, h, type]: StockItem) => w + " × " + h + " mm · " + type;
export const sample = `<div class="flex h-full flex-col justify-between p-[2.5mm]">
  <header class="flex items-center justify-between border-b border-black pb-[1mm] text-[7pt] font-bold tracking-widest">
    <span>FIELD NOTES</span>
    <span>№ 024</span>
  </header>

  <h1 class="text-[17pt] font-black leading-none tracking-tight">
    Ethiopia
  </h1>

  <footer class="flex items-center justify-between text-[7pt]">
    <b class="bg-black px-[1.5mm] py-[0.5mm] text-white">WASHED</b>
    <span>Yirgacheffe · 250 g</span>
  </footer>
</div>`;
