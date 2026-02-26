<span class="dot dot-1">.</span><span class="dot dot-2">.</span><span
  class="dot dot-3">.</span
>

<style>
  .dot {
    opacity: 0;
  }
  .dot-1 {
    animation: dot1 1.2s steps(1) infinite;
  }
  .dot-2 {
    animation: dot2 1.2s steps(1) infinite;
  }
  .dot-3 {
    animation: dot3 1.2s steps(1) infinite;
  }

  @keyframes dot1 {
    0% {
      opacity: 1;
    }
    100% {
      opacity: 0;
    }
  }
  @keyframes dot2 {
    0% {
      opacity: 0;
    }
    33.3% {
      opacity: 1;
    }
    100% {
      opacity: 0;
    }
  }
  @keyframes dot3 {
    0% {
      opacity: 0;
    }
    66.6% {
      opacity: 1;
    }
    100% {
      opacity: 0;
    }
  }
</style>
