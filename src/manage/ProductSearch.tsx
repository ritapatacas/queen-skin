// Looks the product up on inkeedecoder.com while brand and name are typed.
import { useEffect, useState } from "react";
import { failureText, searchProduct } from "./api";

const WAIT_MS = 900;

export function ProductSearch({ text, ready, auto, paused, picked, onPick }: {
  /** Brand and name as typed. */
  text: string;
  ready: boolean;
  /** Search without being asked. */
  auto: boolean;
  /** Something else is being looked up. */
  paused: boolean;
  /** Slug of the result in use; stops the automatic search. */
  picked: string;
  onPick: (slug: string) => void;
}) {
  const [asked, setAsked] = useState("");
  const [state, setState] = useState<{ query: string; results: { slug: string; name: string }[]; note: string } | null>(null);
  const query = ready && !paused && ((auto && !picked) || asked === text) ? text : "";

  useEffect(() => {
    if (!query) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      const res = await searchProduct(query, stop.signal);
      if (stop.signal.aborted) return;
      if ("failure" in res) return setState({ query, results: [], note: failureText(res.failure) });
      const { results } = res.data;
      setState({ query, results, note: results.length ? "" : "Not found. Try the name in English, or paste the ingredients below." });
    }, asked === query ? 0 : WAIT_MS);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [query, asked]);

  const searching = !!query && state?.query !== query;
  return (
    <div>
      <div className="mg-between">
        <span className="mg-label">ingredients and photo{picked === "brand" ? " · from the brand’s page" : " · inkeedecoder.com"}</span>
        {ready && !searching && (!auto || picked || state?.note) && (
          <button type="button" className="mg-text-btn" onClick={() => { setState(null); setAsked(""); setTimeout(() => setAsked(text)); }}>search</button>
        )}
      </div>
      <p role="status" className="mg-found-status">{searching ? "searching…" : state?.note || (!ready ? "Write the brand and name to look it up." : "")}</p>
      {!!state?.results.length && (
        <ul className="mg-results" aria-label="Products found">
          {state.results.map((r) => (
            <li key={r.slug}><button type="button" className="mg-pick" aria-pressed={r.slug === picked} onClick={() => onPick(r.slug)}>{r.name}</button></li>
          ))}
        </ul>
      )}
    </div>
  );
}
