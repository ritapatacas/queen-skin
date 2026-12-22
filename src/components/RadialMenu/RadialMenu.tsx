/**
 * Floating menu: a button that opens a labelled column of actions above it.
 * Works with a click/tap (then pick one), press-and-drag, or the keyboard.
 */

import React, { useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { RadialMenuProps, RadialMenuItem } from './types';

const DEFAULT_CONFIG = {
  animationDuration: 400,
  closeDelay: 300,
  springStiffness: 300,
  springDamping: 20,
  hoverScale: 1.06,
  buttonBgColor: 'rgba(57, 60, 162, 0.9)',
  actionBgColor: '#393CA2',
  buttonIconColor: '#ffffff',
  actionIconColor: '#ffffff',
  hoverGlowColor: 'rgba(255, 255, 255, 0.3)',
  buttonSize: 56,
  actionSize: 44,
  iconSize: 18,
  gap: 8,
  zIndex: 1000,
} as const;

const springTransition = {
  type: 'spring' as const,
  stiffness: DEFAULT_CONFIG.springStiffness,
  damping: DEFAULT_CONFIG.springDamping,
};

const B = DEFAULT_CONFIG.buttonSize;  // 56
const A = DEFAULT_CONFIG.actionSize;   // 44
const G = DEFAULT_CONFIG.gap;          // 8

// Wide enough for the longest label; the button sits in the bottom-right corner.
const CONTAINER_W = 220;
const CONTAINER_H = B;
const BTN_X = CONTAINER_W - B;
const BTN_Y = 0;
const CX = BTN_X + B / 2;

/** Vertical centre of an action, relative to the container's top. */
const actionY = (index: number) => BTN_Y - G - A / 2 - index * (A + G);

interface MainButtonProps {
  isOpen: boolean;
  isPressed: boolean;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerUp: (e: React.PointerEvent) => void;
  onPointerCancel: (e: React.PointerEvent) => void;
  onClick: () => void;
}

const MainButton: React.FC<MainButtonProps> = ({ isOpen, isPressed, onPointerDown, onPointerUp, onPointerCancel, onClick }) => {
  return (
    <motion.button
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onClick={onClick}
      className="radial-menu-button"
      style={{
        position: 'absolute',
        left: BTN_X,
        top: BTN_Y,
        width: B,
        height: B,
        borderRadius: '50%',
        border: 'none',
        backgroundColor: DEFAULT_CONFIG.buttonBgColor,
        color: DEFAULT_CONFIG.buttonIconColor,
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: isOpen
          ? '0 4px 20px rgba(0, 0, 0, 0.3)'
          : '0 2px 10px rgba(0, 0, 0, 0.2)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        zIndex: 1001,
        pointerEvents: 'auto',
        touchAction: 'none',
      }}
      initial={false}
      animate={{
        scale: isPressed ? 0.9 : 1,
        rotate: isOpen ? 90 : 0,
      }}
      transition={springTransition}
      whileHover={{ scale: 1.05 }}
      aria-label={isOpen ? "Close menu" : "Open menu"}
      aria-expanded={isOpen}
    >
      <i className="fa-solid fa-ellipsis" style={{ fontSize: DEFAULT_CONFIG.iconSize * 1.2 }} />
    </motion.button>
  );
};

interface ActionItemProps {
  item: RadialMenuItem;
  isActive: boolean;
  isOpen: boolean;
  index: number;
  onClick: () => void;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
}

const ActionItem: React.FC<ActionItemProps> = ({
  item, isActive, isOpen, index, onClick, onPointerEnter, onPointerLeave,
}) => {
  const delay = index * 0.05;

  return (
    <motion.button
      type="button"
      className="radial-menu-action"
      style={{
        position: 'absolute',
        right: (B - A) / 2,
        top: actionY(index) - A / 2,
        height: A,
        padding: 0,
        border: 'none',
        borderRadius: A / 2,
        display: 'flex',
        alignItems: 'center',
        whiteSpace: 'nowrap',
        backgroundColor: isActive ? '#2E3090' : DEFAULT_CONFIG.actionBgColor,
        color: DEFAULT_CONFIG.actionIconColor,
        cursor: 'pointer',
        zIndex: 1000,
        touchAction: 'none',
        transformOrigin: 'right center',
        boxShadow: '0 2px 10px rgba(0, 0, 0, 0.25)',
      }}
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: isActive ? DEFAULT_CONFIG.hoverScale : 1, opacity: isOpen ? 1 : 0 }}
      exit={{ scale: 0.6, opacity: 0, transition: { duration: 0.12 } }}
      transition={{ ...springTransition, delay }}
      onClick={onClick}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      <span style={{ paddingLeft: 18, fontSize: '0.88rem', fontWeight: 600 }}>{item.label}</span>
      <i className={item.icon} aria-hidden style={{ width: A, textAlign: 'center', fontSize: DEFAULT_CONFIG.iconSize }} />
    </motion.button>
  );
};

export const RadialMenu: React.FC<RadialMenuProps> = ({
  items,
  closeDelay = DEFAULT_CONFIG.closeDelay,
  className,
  liftBy = 0,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [state, setState] = React.useState<{
    isOpen: boolean;
    isPressed: boolean;
    activeId: string | null;
  }>({ isOpen: false, isPressed: false, activeId: null });

  const stateRef = useRef(state);
  stateRef.current = state;

  const lastPointerRef = useRef(0);

  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearCloseTimeout = useCallback(() => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
  }, []);

  const detectActive = useCallback((clientX: number, clientY: number): string | null => {
    const el = containerRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.left + CX + A) return null;
    const index = items.findIndex((_, i) => Math.abs(clientY - (rect.top + actionY(i))) <= (A + G) / 2);
    return items[index]?.id ?? null;
  }, [items]);

  const handleDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);
    clearCloseTimeout();
    if (stateRef.current.isOpen && !stateRef.current.isPressed) {
      setState({ isOpen: false, isPressed: false, activeId: null });
      return;
    }
    setState({ isOpen: true, isPressed: true, activeId: null });
  }, [clearCloseTimeout]);

  const handleMove = useCallback((e: React.PointerEvent) => {
    if (!stateRef.current.isOpen) return;
    setState(prev => ({ ...prev, activeId: detectActive(e.clientX, e.clientY) }));
  }, [detectActive]);

  const runAndClose = useCallback((id: string | null): boolean => {
    const action = id ? items.find(it => it.id === id) : undefined;
    if (!action) return false;
    clearCloseTimeout();
    action.onClick();
    setState({ isOpen: false, isPressed: false, activeId: null });
    return true;
  }, [items, clearCloseTimeout]);

  // Release on the main button: press-and-drag picks the item under the finger;
  // a plain tap leaves the menu open so the next tap can choose an item.
  const handleUp = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    lastPointerRef.current = Date.now();
    try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {}
    if (runAndClose(detectActive(e.clientX, e.clientY) ?? stateRef.current.activeId)) return;
    setState(prev => ({ ...prev, isPressed: false, activeId: null }));
  }, [detectActive, runAndClose]);

  // Keyboard and screen readers only send a click. The click that follows a pointer
  // press is ignored: handleDown/handleUp already dealt with it.
  const handleClick = useCallback(() => {
    if (Date.now() - lastPointerRef.current < 700) return;
    setState(prev => ({ isOpen: !prev.isOpen, isPressed: false, activeId: null }));
  }, []);

  // Release on the overlay (menu already open): tap on an item runs it, tap elsewhere closes.
  const handleOverlayUp = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    if (runAndClose(detectActive(e.clientX, e.clientY))) return;
    clearCloseTimeout();
    closeTimeoutRef.current = setTimeout(() => {
      setState({ isOpen: false, isPressed: false, activeId: null });
    }, closeDelay);
  }, [detectActive, runAndClose, closeDelay, clearCloseTimeout]);

  // The button holds pointer capture (see handleDown), so if the browser cancels the
  // gesture instead of delivering pointerup (common on touch when a scroll/swipe
  // gesture takes over mid-press), this is what fires. Without it, isOpen could get
  // stuck true and the full-screen tracking overlay below would swallow every tap on
  // the rest of the page, including unrelated close buttons elsewhere in the app.
  const handleCancel = useCallback((e: React.PointerEvent) => {
    try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {}
    clearCloseTimeout();
    setState({ isOpen: false, isPressed: false, activeId: null });
  }, [clearCloseTimeout]);

  const handleActionClick = useCallback((item: RadialMenuItem) => {
    if (!stateRef.current.isOpen) return;
    clearCloseTimeout();
    item.onClick();
    setState({ isOpen: false, isPressed: false, activeId: null });
  }, [clearCloseTimeout]);

  const handleEnter = useCallback((id: string) => {
    if (!stateRef.current.isOpen) return;
    setState(prev => ({ ...prev, activeId: id }));
  }, []);

  const handleLeave = useCallback(() => {
    setState(prev => ({ ...prev, activeId: null }));
  }, []);

  React.useEffect(() => {
    if (!state.isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setState({ isOpen: false, isPressed: false, activeId: null });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.isOpen]);

  React.useEffect(() => () => clearCloseTimeout(), [clearCloseTimeout]);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        position: 'fixed',
        bottom: `calc(1.5rem + ${liftBy}px)`,
        right: '1.5rem',
        width: CONTAINER_W,
        height: CONTAINER_H,
        zIndex: DEFAULT_CONFIG.zIndex,
        pointerEvents: state.isOpen ? 'auto' : 'none',
      }}
    >
      {/* Main menu button */}
      <MainButton
        isOpen={state.isOpen}
        isPressed={state.isPressed}
        onPointerDown={handleDown}
        onPointerUp={handleUp}
        onPointerCancel={handleCancel}
        onClick={handleClick}
      />

      {/* Full-screen overlay for pointer tracking when open */}
      {state.isOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 998,
            touchAction: 'none',
          }}
          onPointerMove={handleMove}
          onPointerUp={handleOverlayUp}
        />
      )}

      {/* Action items */}
      <AnimatePresence>
        {state.isOpen && items.map((item, index) => (
          <ActionItem
            key={item.id}
            item={item}
            isActive={state.activeId === item.id}
            isOpen={state.isOpen}
            index={index}
            onClick={() => handleActionClick(item)}
            onPointerEnter={() => handleEnter(item.id)}
            onPointerLeave={handleLeave}
          />
        ))}
      </AnimatePresence>
    </div>
  );
};

/**
 * Convenience hook for creating menu items with the standard icons
 */
export const useRadialMenuItems = (
  handlers: {
    onNight?: () => void;
    onMorning?: () => void;
    onProducts?: () => void;
    onMore?: () => void;
    onAssistant?: () => void;
  }
): RadialMenuItem[] => {
  return useMemo(() => {
    const items: RadialMenuItem[] = [];

    if (handlers.onNight) {
      items.push({
        id: 'night',
        icon: 'fa-solid fa-moon',
        label: 'Night',
        onClick: handlers.onNight,
      });
    }

    if (handlers.onMorning) {
      items.push({
        id: 'morning',
        icon: 'fa-solid fa-sun',
        label: 'Morning',
        onClick: handlers.onMorning,
      });
    }

    if (handlers.onProducts) {
      items.push({
        id: 'products',
        icon: 'fa-solid fa-tag',
        label: 'Products',
        onClick: handlers.onProducts,
      });
    }

    if (handlers.onMore) {
      items.push({
        id: 'more',
        icon: 'fa-solid fa-calendar-days',
        label: 'Week & goals',
        onClick: handlers.onMore,
      });
    }

    if (handlers.onAssistant) {
      items.push({
        id: 'assistant',
        icon: 'fa-solid fa-wand-magic-sparkles',
        label: 'Assistant',
        onClick: handlers.onAssistant,
      });
    }

    return items;
  }, [handlers.onNight, handlers.onMorning, handlers.onProducts, handlers.onMore, handlers.onAssistant]);
};

export default RadialMenu;

export type { RadialMenuProps, RadialMenuItem };