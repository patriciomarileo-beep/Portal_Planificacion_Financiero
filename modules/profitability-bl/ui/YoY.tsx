import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { variation } from "./report-format";

export function YoY({ current, prior }: { current: number; prior: number }) {
  const value = variation(current, prior);
  if (value === null || !Number.isFinite(value)) return <small>YoY —</small>;

  const improved = current > prior;

  return (
    <small className={improved ? "pos" : "neutral"}>
      {improved ? <ArrowUpRight /> : <ArrowDownRight />} YoY {Math.abs(value).toFixed(1)}%
    </small>
  );
}