declare module "virtual:label-bootstrap" {
  const code: string;
  export default code;
}

declare module "virtual:label-runtime" {
  const code: string;
  export default code;
}

declare module "vue/dist/vue.esm-browser.prod.js" {
  export * from "vue";
}

declare module "qrcode-terminal/vendor/QRCode/index.js" {
  export default class Matrix {
    constructor(typeNumber: number, errorCorrectLevel: number);
    addData(data: string): void;
    make(): void;
    getModuleCount(): number;
    isDark(row: number, column: number): boolean;
  }
}
