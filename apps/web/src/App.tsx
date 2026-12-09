import { lazy, Suspense } from "react";
import { Route, Switch } from "wouter";
import { LoadingState } from "@/components/layout/states";
import StartPage from "./pages/StartPage";

// Routes. The first UI ticket replaces StartPage with the app's first screen and wraps
// the app's pages in ONE of the layouts in components/layout (see DESIGN.md §1).
//
// Example pages (src/examples) exist only in development: in a production build
// `import.meta.env.DEV` is false, so this import is removed from the bundle.
const ExampleRoutes = import.meta.env.DEV ? lazy(() => import("@/examples/ExampleRoutes")) : null;

export default function App() {
  return (
    <Suspense fallback={<div className="p-8"><LoadingState rows={3} /></div>}>
      <Switch>
        <Route path="/" component={StartPage} />
        {ExampleRoutes && <Route path="/examples/*?" component={ExampleRoutes} />}
        <Route>
          <div className="p-8 text-muted-foreground">Page not found.</div>
        </Route>
      </Switch>
    </Suspense>
  );
}
