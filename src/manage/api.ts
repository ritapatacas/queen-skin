import type { Product } from "../data/products";

export type Failure = "unauthorized" | "conflict" | "offline" | { message: string };
const PW_KEY = "queen-skin-admin-pw";

export const password = {
  get: () => localStorage.getItem(PW_KEY) ?? "",
  set: (pw: string) => localStorage.setItem(PW_KEY, pw),
  clear: () => localStorage.removeItem(PW_KEY),
};

async function call(pw: string, init: RequestInit = {}): Promise<{ data: { ok?: boolean; error?: string; products?: Product[] | null } } | { failure: Failure }> {
  const res = await fetch("/api/products", {
    ...init,
    headers: { "Content-Type": "application/json", "x-admin-password": pw },
  }).catch(() => null);
  if (!res) return { failure: "offline" };
  if (res.status === 401) return { failure: "unauthorized" };
  if (res.status === 409) return { failure: "conflict" };
  // `pnpm dev` has no API and answers with index.html, hence the check for JSON.
  const data = await res.json().catch(() => null);
  if (!res.ok) return { failure: { message: data?.error ?? `error ${res.status}` } };
  return data?.ok ? { data } : { failure: "offline" };
}

/** Checks the password and returns the saved list (null if the server cannot read it). */
export async function fetchSaved(pw: string): Promise<{ products: Product[] | null } | { failure: Failure }> {
  const res = await call(pw);
  return "failure" in res ? res : { products: res.data.products ?? null };
}

function toBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1]);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

export async function saveProducts(pw: string, products: Product[], base: Product[], files: Map<string, File>): Promise<Failure | null> {
  const wanted = [...files].filter(([name]) => products.some((p) => p.image === name));
  const images = await Promise.all(wanted.map(async ([name, file]) => ({ name, base64: await toBase64(file) })));
  const res = await call(pw, { method: "POST", body: JSON.stringify({ products, base, images }) });
  return "failure" in res ? res.failure : null;
}

export function failureText(f: Failure): string {
  if (f === "unauthorized") return "Wrong password. Try again.";
  if (f === "conflict") return "The list changed while saving. Press save again.";
  if (f === "offline") return "Couldn’t reach the server. Try again in a moment.";
  return `Something went wrong: ${f.message}.`;
}
