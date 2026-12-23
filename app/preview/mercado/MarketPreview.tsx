"use client";

import { useState } from "react";
import NationalBenchmark from "../../market/NationalBenchmark";
import InternationalBenchmark from "../../market/InternationalBenchmark";
import MacroExecutive from "../../market/executive/MacroExecutive";
import RetailExecutive from "../../market/executive/RetailExecutive";

const views = [
  { id: "nacional", label: "Benchmark Nacional" },
  { id: "internacional", label: "Benchmark Internacional" },
  { id: "macro", label: "Macroeconomía e IPoM" },
  { id: "retail", label: "Mercado Retail · CNC" },
] as const;

type View = typeof views[number]["id"];

export default function MarketPreview() {
  const [view, setView] = useState<View>("retail");
  return <div className="portal-shell microsoft-shell">
    <header className="portal-topbar">
      <div className="portal-brand"><img src="/forus.png" alt="Forus" /><span><b>Accountability Portal</b><small>Vista previa local · Mercado</small></span></div>
      <nav className="portal-topnav" aria-label="Vistas de Mercado">
        {views.map(item => <button key={item.id} type="button" className={view === item.id ? "active" : ""} onClick={() => setView(item.id)}>{item.label}</button>)}
      </nav>
    </header>
    <main className="portal-workspace">
      <header className="portal-reportbar"><div className="portal-context"><small>Mercado · vista previa local</small><b>{views.find(item => item.id === view)?.label}</b></div></header>
      {view === "nacional" ? <NationalBenchmark /> : view === "internacional" ? <InternationalBenchmark /> : view === "macro" ? <MacroExecutive canDownload canPresent /> : <RetailExecutive canDownload canPresent />}
    </main>
  </div>;
}
