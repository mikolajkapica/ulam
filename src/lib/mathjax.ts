import mathJaxScriptUrl from "mathjax/es5/tex-mml-chtml.js?url";

type MathJaxApi = {
  startup?: { promise?: Promise<void> };
  loader?: Record<string, unknown>;
  tex?: Record<string, unknown>;
  options?: Record<string, unknown>;
  typesetClear?: (elements?: Element[]) => void;
  typesetPromise?: (elements?: Element[]) => Promise<void>;
};

type MathJaxWindow = Window & {
  MathJax?: MathJaxApi;
};

const SCRIPT_ID = "ulam-mathjax-script";
const SCRIPT_READY_FLAG = "ulamMathjaxReady";

let mathJaxReadyPromise: Promise<MathJaxApi | null> | null = null;
let typesetQueue = Promise.resolve();

function enqueueTypeset(task: () => Promise<void>) {
  typesetQueue = typesetQueue.then(task, task);
  return typesetQueue;
}

function getMathJaxWindow(): MathJaxWindow | null {
  if (typeof window === "undefined") {
    return null;
  }

  return window as MathJaxWindow;
}

function waitForScriptLoad(script: HTMLScriptElement): Promise<void> {
  if (script.dataset[SCRIPT_READY_FLAG] === "1") {
    return Promise.resolve();
  }

  return new Promise<void>((resolve, reject) => {
    const onLoad = () => {
      script.dataset[SCRIPT_READY_FLAG] = "1";
      resolve();
    };

    const onError = () => {
      reject(new Error("Failed to load MathJax script"));
    };

    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener("error", onError, { once: true });
  });
}

async function ensureMathJax(): Promise<MathJaxApi | null> {
  const mathJaxWindow = getMathJaxWindow();
  if (!mathJaxWindow) {
    return null;
  }

  if (mathJaxWindow.MathJax?.typesetPromise) {
    return mathJaxWindow.MathJax;
  }

  if (!mathJaxReadyPromise) {
    mathJaxWindow.MathJax = {
      loader: {
        load: ["[tex]/noerrors", "[tex]/noundefined"],
      },
      tex: {
        packages: {
          "[+]": ["noerrors", "noundefined"],
        },
        inlineMath: [
          ["$", "$"],
          ["\\(", "\\)"],
        ],
        displayMath: [
          ["$$", "$$"],
          ["\\[", "\\]"],
        ],
        processEscapes: true,
      },
      options: {
        skipHtmlTags: ["script", "noscript", "style", "textarea", "pre", "code"],
      },
    };

    mathJaxReadyPromise = (async () => {
      let script = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement("script");
        script.id = SCRIPT_ID;
        script.src = mathJaxScriptUrl;
        script.async = true;
        script.dataset[SCRIPT_READY_FLAG] = "0";
        document.head.appendChild(script);
      }

      await waitForScriptLoad(script);
      await mathJaxWindow.MathJax?.startup?.promise;
      return mathJaxWindow.MathJax ?? null;
    })().catch((error) => {
      console.error("MathJax initialization failed", error);
      mathJaxReadyPromise = null;
      return null;
    });
  }

  return mathJaxReadyPromise;
}

export function mathjax(node: HTMLElement, content: string) {
  let renderToken = 0;
  let destroyed = false;

  async function render(nextContent: string) {
    const token = ++renderToken;
    const safeContent = nextContent ?? "";
    const mathJax = await ensureMathJax();

    if (destroyed || token !== renderToken) {
      return;
    }

    node.innerHTML = safeContent;

    if (!mathJax?.typesetPromise) {
      return;
    }

    await enqueueTypeset(async () => {
      if (destroyed || token !== renderToken) {
        return;
      }

      mathJax.typesetClear?.([node]);
      await mathJax.typesetPromise?.([node]);
    }).catch((error) => {
      console.error("MathJax typeset failed", error);
    });
  }

  void render(content);

  return {
    update(nextContent: string) {
      void render(nextContent);
    },
    destroy() {
      destroyed = true;
      renderToken += 1;
      const mathJax = getMathJaxWindow()?.MathJax;
      mathJax?.typesetClear?.([node]);
    },
  };
}
