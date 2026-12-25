import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MAX_AGE_YEARS, MAX_WEIGHT_KG, MANUAL_REVIEW_WEIGHT_KG } from "@/modules/patient/validation";

export default function SettingsPage() {
  return (
    <Card className="mx-auto max-w-3xl">
      <CardHeader>
        <CardTitle>Encounter policy</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p>Read-only development settings. Clinical sign-off is pending.</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Time zone: India Standard Time (UTC+05:30). Age is calculated at the encounter from the date of
            birth.
          </li>
          <li>
            Measured weight must be recorded on the encounter date, no later than the encounter. Previous-day
            measurements require review.
          </li>
          <li>
            Existing development limits: up to the {MAX_AGE_YEARS}th birthday and {MAX_WEIGHT_KG} kg. Above{" "}
            {MANUAL_REVIEW_WEIGHT_KG} kg, calculation is held for manual review.
          </li>
          <li>
            Patient details are held in this page only. Clearing, refreshing or leaving the calculator ends the
            encounter.
          </li>
        </ul>
      </CardContent>
    </Card>
  );
}
