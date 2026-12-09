import { lazy, Suspense } from "react";
import { Route, Switch } from "wouter";
import { LoadingState } from "@/components/layout/states";
import ActivityPage from "./pages/ActivityPage";
import ExpensesPage from "./pages/ExpensesPage";
import ItineraryPage from "./pages/ItineraryPage";
import JoinPage from "./pages/JoinPage";
import LandingPage from "./pages/LandingPage";
import SettlePage from "./pages/SettlePage";

// Example pages (src/examples) exist only in development: in a production build
// `import.meta.env.DEV` is false, so this import is removed from the bundle.
const ExampleRoutes = import.meta.env.DEV ? lazy(() => import("@/examples/ExampleRoutes")) : null;

export default function App() {
  return (
    <Suspense fallback={<div className="p-8"><LoadingState rows={3} /></div>}>
      <Switch>
        <Route path="/" component={LandingPage} />
        <Route path="/join/:token">{(p) => <JoinPage token={p.token} />}</Route>
        <Route path="/trips/:id/itinerary">{(p) => <ItineraryPage tripId={p.id} />}</Route>
        <Route path="/trips/:id/expenses">{(p) => <ExpensesPage tripId={p.id} />}</Route>
        <Route path="/trips/:id/settle">{(p) => <SettlePage tripId={p.id} />}</Route>
        <Route path="/trips/:id/activity">{(p) => <ActivityPage tripId={p.id} />}</Route>
        {ExampleRoutes && <Route path="/examples/*?" component={ExampleRoutes} />}
        <Route>
          <div className="p-8 text-muted-foreground">Page not found.</div>
        </Route>
      </Switch>
    </Suspense>
  );
}
