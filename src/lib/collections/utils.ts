import { hslToHex } from "$lib/utils";

export function textBookColors(hue: number) {
  return {
    bgFrom: hslToHex(hue, 75, 20),
    bgTo: hslToHex(hue, 80, 15),
    spine: hslToHex(hue, 70, 25),
    accent: hslToHex(hue, 60, 75),
    line: hslToHex(hue, 70, 50),
  };
}
