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

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handler = () => {
      const scrollLeft = container.scrollLeft;
      const width = container.clientWidth;
      if (width === 0) return;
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
        container.scrollTo({
          left: targetScroll,
          behavior: "smooth",
        });
      }
    }
  }, [activeTab, sections]);

  return (
    <div
      ref={containerRef}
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
