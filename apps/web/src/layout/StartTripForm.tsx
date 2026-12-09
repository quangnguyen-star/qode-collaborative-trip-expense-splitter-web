import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { routes, site } from "@/config/site";
import { api } from "@/lib/api";

// Creates a trip (POST /api/trips) and lands the organiser on its itinerary.
export function StartTripForm() {
  const [, navigate] = useLocation();
  const [name, setName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [currency, setCurrency] = useState(site.currency);
  const create = useMutation({
    mutationFn: api.createTrip,
    onSuccess: (res) => navigate(routes.itinerary(res.trip.id)),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    create.mutate({ name, ownerName, currency: currency.toUpperCase() });
  }

  return (
    <Card className="text-left">
      <CardContent>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="trip-name">Trip name</Label>
            <Input id="trip-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="owner-name">Your name</Label>
            <Input id="owner-name" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} maxLength={80} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="trip-currency">Currency (3-letter code)</Label>
            <Input id="trip-currency" value={currency} onChange={(e) => setCurrency(e.target.value)} minLength={3} maxLength={3} required />
          </div>
          {create.isError ? (
            <p role="alert" className="text-sm text-destructive">
              We could not create the trip. Check the details and try again.
            </p>
          ) : null}
          <Button type="submit" className="w-full" disabled={create.isPending}>
            {create.isPending ? "Creating" : "Start a trip"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
