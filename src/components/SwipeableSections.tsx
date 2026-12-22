import { useRef, useEffect, type ReactNode } from "react";

export function SwipeableSections({
  sections,
  activeTab,
  onTabChange,
}: {
  sections: { id: string; content: ReactNode }[];
  activeTab: string;
  onTabChange: (id: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  // Set while scrolling to a tab chosen elsewhere: the tabs passed on the way are not picks.
  const targetRef = useRef<number | null>(null);
  const mountedRef = useRef(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handler = () => {
      const scrollLeft = container.scrollLeft;
      const width = container.clientWidth;
      if (width === 0) return;
      if (targetRef.current !== null) {
        if (Math.abs(scrollLeft - targetRef.current) <= 2) targetRef.current = null;
        return;
      }
      const sectionIndex = Math.round(scrollLeft / width);
      const section = sections[sectionIndex];
      if (section && section.id !== activeTab) {
        onTabChange(section.id);
      }
    };

    container.addEventListener("scroll", handler, { passive: true });
    return () => container.removeEventListener("scroll", handler);
  }, [sections, activeTab, onTabChange]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const sectionIndex = sections.findIndex(s => s.id === activeTab);
    if (sectionIndex >= 0) {
      const targetScroll = sectionIndex * container.clientWidth;
      if (Math.abs(container.scrollLeft - targetScroll) > 1) {
        targetRef.current = targetScroll;
        container.scrollTo({
          left: targetScroll,
          behavior: mountedRef.current ? "smooth" : "instant",
        });
      }
    }
    mountedRef.current = true;
    // `sections` is a new array on every render; only a tab change should scroll.
  }, [activeTab]);

  return (
    <div
      ref={containerRef}
      onPointerDown={() => { targetRef.current = null; }}
      style={{
        display: "flex",
        overflowX: "auto",
        scrollSnapType: "x mandatory",
        WebkitOverflowScrolling: "touch",
        scrollbarWidth: "none",
        msOverflowStyle: "none",
        height: "100dvh",
      }}
    >
      {sections.map((section) => (
        <div
          key={section.id}
          data-section={section.id}
          style={{
            minWidth: "100%",
            scrollSnapAlign: "start",
            overflowY: "auto",
            overflowX: "hidden",
            height: "100%",
            scrollSnapType: "y proximity",
            WebkitOverflowScrolling: "touch",
          }}
        >
          {section.content}
        </div>
      ))}
    </div>
  );
}
