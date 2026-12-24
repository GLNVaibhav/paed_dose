import { ResultsSummary } from "@/components/results/results-summary";

export default function ResultsPage() {
  return <ResultsSummary input={{ patient: null, medication: null, formulation: null, protocol: null, calculationResult: null, safetyEvaluation: null }} />;
}
