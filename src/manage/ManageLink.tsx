import { ALL_PRODUCTS } from "../data/products";
import { MANAGE_URL, openManage } from "./route";
import "./manage.css";

/** Block that leads from the app to the manage page, with what needs attention. */
export function ManageLink() {
  const low = ALL_PRODUCTS.filter((p) => !p.finished && p.runningLow).length;
  const finished = ALL_PRODUCTS.filter((p) => p.finished).length;
  const summary = [low && `${low} running low`, finished && `${finished} finished`].filter(Boolean).join(" · ");
  return (
    <a
      className="mg-link"
      href={MANAGE_URL}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        openManage();
      }}
    >
      <span>
        <span className="mg-link-title">manage products</span>
        <span className="mg-link-sub">{summary || "Mark what is running low or finished"}</span>
      </span>
      <i className="fa-solid fa-arrow-right" aria-hidden />
    </a>
  );
}
