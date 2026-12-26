<script setup lang="ts">
defineProps<{ name: keyof typeof paths }>();
const paths = {
  print: "M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6zM17 12h1",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
  bluetooth: "M6 7l11 10-5 5V2l5 5L6 17",
  code: "m7 7-5 5 5 5M17 7l5 5-5 5M14 4l-4 16",
  fit: "M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  check: "M4 12l5 5L20 6",
  close: "M6 6l12 12M18 6 6 18",
  ruler: "M2 7h20v10H2zM6 7v4m4-4v2m4-2v4m4-4v2",
  tag: "M3 4h10l9 8-9 8H3zM8 12h.1",
  settings: "M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z",
  terminal: "m4 6 6 6-6 6m9 0h7",
};
</script>
<template>
  <svg
    aria-hidden="true"
    width="17"
    height="17"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path :d="paths[name]" />
  </svg>
</template>
