# useWarm: load heavy sections when visible, or when engaged and near

```js
import { useEffect, useState } from "react";

/** True while the element is on screen (with a margin). */
export function useInView(ref, margin = "120px") {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) { setSeen(true); return undefined; }
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margin]);
  return seen;
}

// Set once the visitor moves the mouse, clicks, touches, uses the wheel or a key.
// "scroll" is left out on purpose: smooth scrolling and scroll restoration fire it during load.
let engaged = false;
const waiting = new Set();
const EVENTS = ["pointermove", "pointerdown", "wheel", "keydown", "touchstart"];
function engage() {
  if (engaged) return;
  engaged = true;
  for (const ev of EVENTS) window.removeEventListener(ev, engage, true);
  for (const fn of waiting) fn();
  waiting.clear();
}
function useEngaged() {
  const [now, setNow] = useState(engaged);
  useEffect(() => {
    if (engaged) { setNow(true); return undefined; }
    if (!waiting.size) for (const ev of EVENTS) window.addEventListener(ev, engage, { capture: true, passive: true });
    const fn = () => setNow(true);
    waiting.add(fn);
    return () => waiting.delete(fn);
  }, []);
  return now;
}

/** Latches true once the section is visible, or the visitor engaged and it is within `margin`. */
export function useWarm(ref, margin = "600px") {
  const near = useInView(ref, margin);
  const visible = useInView(ref, "0px");
  const active = useEngaged();
  const [warm, setWarm] = useState(false);
  useEffect(() => {
    if (!warm && (visible || (active && near))) setWarm(true);
  }, [warm, visible, active, near]);
  return warm;
}
```

## Usage

```jsx
const Scene = dynamic(() => import("./HeavyScene"), { ssr: false });

function Section() {
  const ref = useRef(null);
  const warm = useWarm(ref);
  const onScreen = useInView(ref);           // pause the loop when false
  return (
    <section ref={ref}>
      {warm ? <Scene running={onScreen} /> : <img src="/scene-preview.webp" width={800} height={450} alt="Preview of the scene" />}
    </section>
  );
}
```

Inside the scene, stop `requestAnimationFrame` when `running` is false or `document.hidden` is true.
