import { useEffect, useRef } from "react";

/** Eases a section in the first time it is scrolled to. Sections already on screen are left alone. */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || element.getBoundingClientRect().top < innerHeight) return;
    element.dataset.reveal = "waiting";
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      element.dataset.reveal = "shown";
      seen.disconnect();
    });
    seen.observe(element);
    return () => {
      seen.disconnect();
      delete element.dataset.reveal;
    };
  }, []);
  return ref;
}
