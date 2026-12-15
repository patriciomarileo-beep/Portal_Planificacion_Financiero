import { notFound } from "next/navigation";
import MarketPreview from "./MarketPreview";
import "../../market/executive/executive.css";

export default function Page() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <MarketPreview />;
}
