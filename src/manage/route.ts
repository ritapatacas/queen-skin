// Addresses: /?p=night|morning|products|more for the app, /?p=management to manage products.
import { useEffect, useState } from "react";

export const MANAGE_URL = "?p=management";
const pageParam = () => new URLSearchParams(window.location.search).get("p");

const TAB_NAMES: Record<string, string> = { noite: "night", manha: "morning", produtos: "products", mais: "more" };

/** Tab id named in the address, or null. */
export function tabFromUrl(): string | null {
  const name = pageParam();
  return Object.keys(TAB_NAMES).find((id) => TAB_NAMES[id] === name) ?? null;
}

export function setTabInUrl(id: string) {
  window.history.replaceState(null, "", `?p=${TAB_NAMES[id]}`);
}

const isManage = () => pageParam() === "management";

export function openManage() {
  window.history.pushState(null, "", MANAGE_URL);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export function closeManage(tab = "produtos") {
  window.history.pushState(null, "", `?p=${TAB_NAMES[tab]}`);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export function useIsManagePage() {
  const [manage, setManage] = useState(isManage);
  useEffect(() => {
    const update = () => {
      setManage(isManage());
      window.scrollTo({ top: 0, behavior: "instant" });
    };
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);
  return manage;
}
