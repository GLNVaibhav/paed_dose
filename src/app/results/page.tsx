import { redirect } from "next/navigation";

// A result belongs to the in-memory encounter, not a shareable URL.
export default function ResultsPage() {
  redirect("/calculator");
}
