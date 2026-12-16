/** Presenta la comparación interanual de los indicadores B&L. */
import {
  ArrowDownRight,
  ArrowUpRight,
} from "lucide-react";

import { variation } from "../model/report-formatters";

type YoYProps = {
  current: number;
  prior: number;
};

export function YoY({ current, prior }: YoYProps) {
    const value = variation(current, prior);
      if (value === null || !Number.isFinite(value)) return <small>YoY —</small>;
      const improved = current > prior;
      return (
        <small className={improved ? "pos" : "neutral"}>
          {improved ? <ArrowUpRight /> : <ArrowDownRight />} YoY {Math.abs(value).toFixed(1)}%
        </small>
    );
}