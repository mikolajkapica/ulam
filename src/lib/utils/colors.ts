export function hueToHex(hue: number): string {
  const h = hue / 60;
  const c = 1;
  const x = 1 - Math.abs((h % 2) - 1);

  let r = 0,
    g = 0,
    b = 0;
  if (h >= 0 && h < 1) [r, g, b] = [c, x, 0];
  else if (h >= 1 && h < 2) [r, g, b] = [x, c, 0];
  else if (h >= 2 && h < 3) [r, g, b] = [0, c, x];
  else if (h >= 3 && h < 4) [r, g, b] = [0, x, c];
  else if (h >= 4 && h < 5) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const toHex = (n: number) =>
    Math.round(n * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function hslToHex(h: number, s: number, l: number): string {
  l /= 100;
  const a = (s * Math.min(l, 1 - l)) / 100;
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export function hslColors(hue: number) {
  return {
    bgFrom: hslToHex(hue, 75, 20),
    bgTo: hslToHex(hue, 80, 15),
    spine: hslToHex(hue, 70, 25),
    accent: hslToHex(hue, 60, 75),
    line: hslToHex(hue, 70, 50),
  };
}
