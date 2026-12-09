import { Lock } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export function TripLockBanner() {
  return (
    <Alert data-testid="trip-locked-banner">
      <Lock aria-hidden="true" />
      <AlertTitle>Trip locked</AlertTitle>
      <AlertDescription>The organizer locked this trip. Expenses can no longer be added, and only the organizer can edit them.</AlertDescription>
    </Alert>
  );
}
