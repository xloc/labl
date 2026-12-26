import { __unstable__loadDesignSystem as loadDesignSystem } from "tailwindcss";
import theme from "tailwindcss/theme.css?raw";
export const tailwindClasses = loadDesignSystem(theme).then((ds) =>
  ds.getClassList().map(([name]) => name),
);
