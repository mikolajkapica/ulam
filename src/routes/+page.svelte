<script lang="ts">
  import { renderMarkdownWithKatex } from "$lib/utils";
  import { Button } from "$lib/components/ui/button";
  import {
    BookOpen,
    Zap,
    ChevronRight,
    ChevronLeft,
    BrainCircuit,
    Pencil,
  } from "@lucide/svelte";
</script>

<div
  class="relative min-h-screen bg-background text-foreground selection:bg-foreground selection:text-background font-sans overflow-hidden"
>
  <!-- Subtle Grid Background -->
  <div
    class="pointer-events-none absolute inset-0 z-0 flex justify-center opacity-30 [mask-image:linear-gradient(to_bottom,white,transparent)]"
  >
    <div
      class="absolute inset-0 bg-[linear-gradient(to_right,#8080801a_1px,transparent_1px),linear-gradient(to_bottom,#8080801a_1px,transparent_1px)] bg-[size:24px_24px]"
    ></div>
  </div>

  <!-- Navbar -->
  <header
    class="relative z-10 mx-auto max-w-6xl px-6 py-8 flex items-center justify-between"
  >
    <div class="flex items-center">
      <h1 class="text-3xl font-bold tracking-tight">Ulam</h1>
    </div>
    <div class="flex items-center gap-4">
      <a
        href="/app"
        class="text-sm font-medium hover:text-muted-foreground transition-colors hidden sm:block"
        >Log in</a
      >
      <Button
        href="/app"
        class="bg-foreground text-background hover:bg-foreground/90 text-xs font-bold uppercase tracking-wider px-6"
      >
        Open App
      </Button>
    </div>
  </header>

  <!-- Hero Section -->
  <main
    class="relative z-10 mx-auto max-w-6xl px-6 pt-20 pb-32 sm:pt-32 sm:pb-40 text-center lg:text-left flex flex-col lg:flex-row items-center gap-16"
  >
    <div class="flex-1 space-y-8 relative">
      <div
        class="inline-flex items-center gap-2 px-3 py-1 bg-muted/30 border border-border/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground rounded-sm"
      >
        <span class="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
        Ulam v1.0 is now available
      </div>

      <h1
        class="text-5xl sm:text-7xl font-bold tracking-tighter text-foreground leading-[1.05]"
      >
        Master math.<br />
        <span class="text-muted-foreground">All in one place.</span>
      </h1>

      <p
        class="max-w-xl text-lg text-muted-foreground leading-relaxed mx-auto lg:mx-0 font-medium"
      >
        The ultimate workspace for students and mathematicians. Practice solving
        problems, draw solutions by hand, organize your university studies, and
        get AI-powered hints when you're stuck.
      </p>

      <div
        class="flex flex-col sm:flex-row items-center gap-4 pt-4 justify-center lg:justify-start"
      >
        <Button
          href="/app"
          class="h-12 w-full sm:w-auto bg-foreground text-background hover:bg-foreground/90 font-bold text-sm px-8 gap-2"
        >
          Start Practicing <ChevronRight class="w-4 h-4" />
        </Button>
      </div>
    </div>

    <!-- App Mockup Window (Opencode/Zed style) -->
    <div
      class="flex-1 w-full max-w-2xl lg:max-w-none perspective-1000 hidden md:block"
    >
      <div
        class="rounded-lg border border-border/50 bg-background shadow-2xl overflow-hidden transform-gpu rotate-x-2 rotate-y-[-4deg] transition-transform duration-700 hover:rotate-0 flex flex-col"
      >
        <!-- Browser Chrome -->
        <div
          class="h-10 border-b border-border/50 bg-muted/10 flex items-center px-4 gap-4 shrink-0"
        >
          <div class="flex gap-1.5">
            <div class="w-3 h-3 rounded-full bg-border/80"></div>
            <div class="w-3 h-3 rounded-full bg-border/80"></div>
            <div class="w-3 h-3 rounded-full bg-border/80"></div>
          </div>
          <div class="flex-1 flex justify-center">
            <div
              class="h-6 w-48 bg-background border border-border/50 rounded flex items-center justify-center text-[10px] text-muted-foreground font-medium"
            >
              ulam.kapica.click
            </div>
          </div>
          <div class="w-12"></div>
          <!-- Spacer for balance -->
        </div>

        <!-- App Body -->
        <div class="flex h-[400px] w-full">
          <!-- Sidebar (List of Problems) -->
          <aside
            class="w-56 border-r border-border/50 flex flex-col bg-muted/5 text-left"
          >
            <header
              class="flex items-center p-3 border-b border-border/50 shrink-0 gap-2 h-12 bg-background"
            >
              <div
                class="w-6 h-6 rounded flex items-center justify-center hover:bg-muted/50 text-muted-foreground"
              >
                <ChevronLeft class="w-4 h-4" />
              </div>
              <span class="font-bold text-sm truncate">Probability_Set8</span>
            </header>
            <div class="flex-1 overflow-y-auto flex flex-col">
              <div
                class="p-4 pr-2 hover:bg-accent/50 text-xs font-medium text-foreground/80 shrink-0 line-clamp-3 leading-normal"
              >
                Problem 1. Let the cumulative distribution function of a random
                variable X be given...
              </div>
              <div
                class="p-4 pr-2 bg-accent/80 text-xs font-bold text-foreground shrink-0 line-clamp-3 leading-normal border-l-2 border-foreground"
              >
                Problem 2. Let X have a uniform distribution U([0,3]). Find the
                density function...
              </div>
              <div
                class="p-4 pr-2 hover:bg-accent/50 text-xs font-medium text-foreground/80 shrink-0 line-clamp-3 leading-normal"
              >
                Problem 3. Let X have a standard normal distribution N(0,1).
                Find the density...
              </div>
              <div
                class="p-4 pr-2 hover:bg-accent/50 text-xs font-medium text-foreground/80 shrink-0 line-clamp-3 leading-normal"
              >
                Problem 4. Let U ~ U(0,1). Find the distribution...
              </div>
            </div>
          </aside>

          <!-- Main Content (Problem View) -->
          <main
            class="flex-1 bg-background p-6 flex flex-col gap-6 overflow-hidden relative text-left"
          >
            <div
              class="prose prose-sm max-w-none dark:prose-invert text-foreground font-medium [&>p]:m-0"
            >
              {@html renderMarkdownWithKatex(
                "Problem 2. Let X have a uniform distribution $U([0,3])$. Find the density function.",
              )}
            </div>

            <div
              class="border border-border/50 rounded-lg overflow-hidden bg-background flex flex-col h-40 shrink-0"
            >
              <div
                class="w-full bg-muted/50 shrink-0 flex items-center justify-between px-2 py-1 border-b border-border/50"
              >
                <div class="flex items-center gap-2">
                  <div
                    class="px-3 py-1 bg-background text-foreground text-[10px] font-bold uppercase tracking-wider rounded shadow-sm"
                  >
                    Draw
                  </div>
                  <div
                    class="px-3 py-1 text-muted-foreground text-[10px] font-bold uppercase tracking-wider hover:text-foreground cursor-pointer"
                  >
                    Type
                  </div>
                </div>
              </div>
              <div class="flex-1 relative bg-muted/5">
                <div
                  class="absolute inset-0 opacity-10"
                  style="background-image: radial-gradient(circle, currentColor 1px, transparent 1px); background-size: 20px 20px;"
                ></div>
                <div
                  class="absolute right-2 top-2 text-muted-foreground/50 flex items-center gap-1 text-[10px] uppercase font-bold"
                >
                  <Pencil class="w-3 h-3" /> Canvas
                </div>
                <!-- Actual handwritten math representation -->
                <svg
                  width="100%"
                  height="100%"
                  viewBox="0 0 300 100"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  class="absolute inset-0 opacity-80 stroke-foreground"
                >
                  <!-- f_X(x) = 1/3 -->
                  <!-- 'f' -->
                  <path
                    d="M 35 30 C 40 20, 50 15, 45 35 C 40 55, 30 75, 25 80"
                    stroke-width="2"
                    stroke-linecap="round"
                  />
                  <!-- underscore X -->
                  <path
                    d="M 45 75 L 55 85 M 55 75 L 45 85"
                    stroke-width="1.5"
                    stroke-linecap="round"
                  />
                  <!-- (x) -->
                  <path
                    d="M 60 40 C 55 50, 55 60, 60 70"
                    stroke-width="2"
                    stroke-linecap="round"
                  />
                  <path
                    d="M 70 45 L 85 65 M 85 45 L 70 65"
                    stroke-width="2"
                    stroke-linecap="round"
                  />
                  <path
                    d="M 95 40 C 100 50, 100 60, 95 70"
                    stroke-width="2"
                    stroke-linecap="round"
                  />
                  <!-- = -->
                  <path
                    d="M 110 50 L 130 50 M 110 60 L 130 60"
                    stroke-width="2"
                    stroke-linecap="round"
                  />
                  <!-- 1/3 -->
                  <path
                    d="M 150 45 L 150 65"
                    stroke-width="2"
                    stroke-linecap="round"
                  />
                  <path
                    d="M 140 70 L 160 70"
                    stroke-width="2"
                    stroke-linecap="round"
                  />
                  <path
                    d="M 145 80 C 155 80, 160 85, 150 90 C 160 95, 155 100, 145 100"
                    stroke-width="2"
                    stroke-linecap="round"
                  />
                </svg>
              </div>
              <div
                class="h-3 w-full bg-muted border-t border-border flex items-center justify-center shrink-0 cursor-ns-resize"
              >
                <div class="w-8 h-1 bg-muted-foreground/30 rounded-full"></div>
              </div>
            </div>

            <div class="space-y-4">
              <Button
                class="w-32 h-8 text-[10px] uppercase font-bold tracking-wider"
                >Get Feedback</Button
              >

              <div
                class="border border-border/50 rounded-md overflow-hidden bg-muted/10"
              >
                <div
                  class="flex items-center justify-between p-3 bg-muted/30 border-b border-border/50 text-[10px] uppercase tracking-wider font-bold"
                >
                  Hint Step 1
                  <ChevronRight
                    class="w-4 h-4 transform rotate-90 text-muted-foreground"
                  />
                </div>
                <div
                  class="p-3 text-xs font-medium text-muted-foreground leading-relaxed [&>p]:m-0"
                >
                  {@html renderMarkdownWithKatex(
                    "The solution requires applying the properties of the uniform distribution. Think about what the constant density must be for the area to equal $1$ over the interval $[0,3]$.",
                  )}
                </div>
              </div>
            </div>

            <div
              class="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-background to-transparent pointer-events-none"
            ></div>
          </main>
        </div>
      </div>
    </div>
  </main>

  <!-- Features Grid Section -->
  <section
    id="features"
    class="relative z-10 border-t border-border/50 bg-background pt-24 pb-32"
  >
    <div class="mx-auto max-w-6xl px-6">
      <div class="mb-16">
        <h2
          class="text-3xl font-bold tracking-tight mb-4 text-foreground text-center sm:text-left"
        >
          The complete toolkit for students.
        </h2>
        <p
          class="text-muted-foreground max-w-2xl text-base text-center sm:text-left mx-auto sm:mx-0 font-medium leading-relaxed"
        >
          From organizing massive collections of lists and lectures to solving
          complex equations with AI assistance. Ulam replaces your fragmented
          study tools.
        </p>
      </div>

      <div
        class="grid md:grid-cols-2 lg:grid-cols-4 gap-px bg-border/50 border border-border/50"
      >
        <!-- Feature 1 -->
        <div
          class="bg-background p-8 group hover:bg-muted/10 transition-colors"
        >
          <div
            class="mb-6 border border-border/50 w-12 h-12 flex items-center justify-center bg-muted/20 text-foreground group-hover:bg-foreground group-hover:text-background transition-colors rounded-sm"
          >
            <BookOpen class="w-5 h-5" />
          </div>
          <h3 class="mb-3 text-lg font-bold">University OS</h3>
          <p class="text-sm text-muted-foreground leading-relaxed font-medium">
            Group your subjects, problem lists, and lectures into nested
            collections. Keep your semester perfectly structured.
          </p>
        </div>

        <!-- Feature 2 -->
        <div
          class="bg-background p-8 group hover:bg-muted/10 transition-colors"
        >
          <div
            class="mb-6 border border-border/50 w-12 h-12 flex items-center justify-center bg-muted/20 text-foreground group-hover:bg-foreground group-hover:text-background transition-colors rounded-sm"
          >
            <Zap class="w-5 h-5" />
          </div>
          <h3 class="mb-3 text-lg font-bold">Perfect Math</h3>
          <p class="text-sm text-muted-foreground leading-relaxed font-medium">
            Flawless rendering of complex formulas. Write equations naturally
            and see them render beautifully and instantly.
          </p>
        </div>

        <!-- Feature 3 -->
        <div
          class="bg-background p-8 group hover:bg-muted/10 transition-colors"
        >
          <div
            class="mb-6 border border-border/50 w-12 h-12 flex items-center justify-center bg-muted/20 text-foreground group-hover:bg-foreground group-hover:text-background transition-colors rounded-sm"
          >
            <Pencil class="w-5 h-5" />
          </div>
          <h3 class="mb-3 text-lg font-bold">Handwritten Logic</h3>
          <p class="text-sm text-muted-foreground leading-relaxed font-medium">
            Not everything can be typed. Integrated infinite canvases let you
            sketch out diagrams, graphs, and hand-drawn proofs.
          </p>
        </div>

        <!-- Feature 4 -->
        <div
          class="bg-background p-8 group hover:bg-muted/10 transition-colors"
        >
          <div
            class="mb-6 border border-border/50 w-12 h-12 flex items-center justify-center bg-muted/20 text-foreground group-hover:bg-foreground group-hover:text-background transition-colors rounded-sm"
          >
            <BrainCircuit class="w-5 h-5" />
          </div>
          <h3 class="mb-3 text-lg font-bold">AI Tutor</h3>
          <p class="text-sm text-muted-foreground leading-relaxed font-medium">
            Stuck on a tricky integral? Get step-by-step hints, conceptual
            explanations, or full solutions powered by advanced AI.
          </p>
        </div>
      </div>
    </div>
  </section>

  <!-- CTA Section -->
  <section class="border-t border-border/50 bg-muted/10 py-24 text-center px-6">
    <h2 class="text-3xl font-bold tracking-tight mb-6">
      Acing your exams starts here.
    </h2>
    <Button
      href="/app"
      class="bg-foreground text-background hover:bg-foreground/90 font-bold text-sm px-8 h-12 w-full sm:w-auto uppercase tracking-wider"
    >
      Enter Ulam <ChevronRight class="w-4 h-4 ml-2" />
    </Button>
  </section>
</div>

<style>
  :global(html) {
    scroll-behavior: smooth;
  }

  .perspective-1000 {
    perspective: 1000px;
  }
</style>
