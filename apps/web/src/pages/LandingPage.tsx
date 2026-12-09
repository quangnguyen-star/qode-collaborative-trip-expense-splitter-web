import { Plane, Receipt, Share2 } from "lucide-react";
import { Section, SiteLayout } from "@/components/layout/site-layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StartTripForm } from "@/layout/StartTripForm";

const steps = [
  { icon: Plane, title: "Start a trip", text: "Name it, pick a currency and add yourself as the organiser." },
  { icon: Share2, title: "Invite and plan", text: "Share one link. Friends join without an account, add ideas and vote on them." },
  { icon: Receipt, title: "Split and settle", text: "Log who paid for what and get the fewest payments that square everyone up." },
];

export default function LandingPage() {
  const cta = (
    <Button asChild>
      <a href="#start">Start a trip</a>
    </Button>
  );
  return (
    <SiteLayout links={[]} actions={cta}>
      <Section className="text-center">
        <h1 className="mx-auto max-w-3xl text-4xl font-semibold tracking-tight text-balance md:text-5xl xl:text-6xl">
          Plan the trip together. Split the costs fairly.
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">
          One shared itinerary, one running tally of expenses, and a simple way to pay each other back.
        </p>
        <div className="mt-8 flex justify-center">
          <Button size="lg" asChild>
            <a href="#start">Start a trip</a>
          </Button>
        </div>
      </Section>

      <Section muted>
        <h2 className="text-center text-3xl font-semibold tracking-tight">How it works</h2>
        <ol className="mt-10 grid gap-6 md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title}>
              <Card className="h-full">
                <CardHeader>
                  <span className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                    <s.icon className="size-5" aria-hidden="true" />
                  </span>
                  <CardTitle>
                    {i + 1}. {s.title}
                  </CardTitle>
                  <CardDescription>{s.text}</CardDescription>
                </CardHeader>
                <CardContent />
              </Card>
            </li>
          ))}
        </ol>
      </Section>

      <Section className="text-center">
        <div id="start" className="mx-auto max-w-md scroll-mt-24">
          <h2 className="text-3xl font-semibold tracking-tight">Start a trip</h2>
          <p className="mt-2 mb-6 text-muted-foreground">It takes under a minute and nobody has to sign up.</p>
          <StartTripForm />
        </div>
      </Section>
    </SiteLayout>
  );
}
