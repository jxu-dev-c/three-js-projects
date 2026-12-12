import * as React from "react";

export interface OpWindowProps {
  title: string;
  years: string;
  callToAction: string;
  code?: string;
  hidden?: boolean;
}

export default function OpWindow({ title, years, callToAction, code, hidden }: OpWindowProps) {
  return (
    <aside className={`op-window ${hidden ? "is-hidden" : ""}`} aria-hidden={hidden}>
      {code && <div className="op-window__head hud-data">{code}</div>}
      <h1 className="op-window__title">{title}</h1>
      <div className="op-window__years dd-html" dangerouslySetInnerHTML={{ __html: years }} />
      <div className="op-window__cta dd-html" dangerouslySetInnerHTML={{ __html: callToAction }} />
    </aside>
  );
}
