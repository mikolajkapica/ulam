<script lang="ts">
  import { onMount, onDestroy } from "svelte";

  interface Props {
    class?: string;
  }

  let { class: className = "" }: Props = $props();

  let canvas: HTMLCanvasElement;
  let container: HTMLDivElement;

  function isPrime(n: number): boolean {
    if (n < 2) return false;
    if (n === 2) return true;
    if (n % 2 === 0) return false;
    for (let i = 3; i * i <= n; i += 2) {
      if (n % i === 0) return false;
    }
    return true;
  }

  function drawUlamSpiral() {
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = container.getBoundingClientRect();

    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;

    ctx.scale(dpr, dpr);

    const cellSize = 4;
    const gap = 1;
    const cols = Math.ceil(rect.width / (cellSize + gap));
    const rows = Math.ceil(rect.height / (cellSize + gap));
    const centerX = Math.floor(cols / 2);
    const centerY = Math.floor(rows / 2);

    ctx.fillStyle = "transparent";
    ctx.fillRect(0, 0, rect.width, rect.height);

    const maxNum = Math.max(cols, rows) ** 2;
    const spiral: { x: number; y: number; n: number }[] = [];

    let x = 0;
    let y = 0;
    let dx = 0;
    let dy = -1;
    let step = 0;

    for (let n = 1; n <= maxNum; n++) {
      spiral.push({ x, y, n });

      if (x === y || (x < 0 && x === -y) || (x > 0 && x === 1 - y)) {
        const temp = dx;
        dx = -dy;
        dy = temp;
      }

      x += dx;
      y += dy;
    }

    for (const { x, y, n } of spiral) {
      const drawX = centerX + x;
      const drawY = centerY + y;

      if (drawX >= 0 && drawX < cols && drawY >= 0 && drawY < rows) {
        const pixelX = drawX * (cellSize + gap);
        const pixelY = drawY * (cellSize + gap);

        if (isPrime(n)) {
          ctx.fillStyle = "rgba(220, 38, 38, 0.6)";
          ctx.fillRect(pixelX, pixelY, cellSize, cellSize);
        } else {
          ctx.fillStyle = "rgba(100, 100, 100, 0.15)";
          ctx.fillRect(pixelX, pixelY, cellSize, cellSize);
        }
      }
    }
  }

  let resizeObserver: ResizeObserver;

  onMount(() => {
    drawUlamSpiral();

    resizeObserver = new ResizeObserver(() => {
      drawUlamSpiral();
    });

    if (container) {
      resizeObserver.observe(container);
    }
  });

  onDestroy(() => {
    if (resizeObserver) {
      resizeObserver.disconnect();
    }
  });
</script>

<div bind:this={container} class="absolute inset-0 overflow-hidden {className}">
  <canvas bind:this={canvas} class="w-full h-full"></canvas>
</div>
