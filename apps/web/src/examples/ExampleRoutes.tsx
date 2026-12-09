import type { ReactNode } from "react";
import { Route, Switch } from "wouter";
import { SidebarLayout } from "@/components/layout/sidebar-layout";
import BookingsExample from "./BookingsExample";
import DashboardExample from "./DashboardExample";
import DetailExample from "./DetailExample";
import ExamplesIndex from "./ExamplesIndex";
import FormExample from "./FormExample";
import LandingExample from "./LandingExample";
import ListExample from "./ListExample";
import LoginExample from "./LoginExample";
import ProfileExample from "./ProfileExample";
import SettingsExample from "./SettingsExample";
import ShopExample from "./ShopExample";
import { businessNav, sampleUser } from "./routes";

// Every example page. Loaded only in development (see App.tsx). The business-app pages
// share one sidebar layout; the others bring their own layout inside the page.
// A signed-in app passes its real user and sign-out handler the same way.
const Business = ({ children }: { children: ReactNode }) => (
  <SidebarLayout groups={businessNav} user={sampleUser}>
    {children}
  </SidebarLayout>
);

export default function ExampleRoutes() {
  return (
    <Switch>
      <Route path="/examples" component={ExamplesIndex} />
      <Route path="/examples/dashboard"><Business><DashboardExample /></Business></Route>
      <Route path="/examples/list"><Business><ListExample /></Business></Route>
      <Route path="/examples/list/:id">{(p) => <Business><DetailExample id={p.id} /></Business>}</Route>
      <Route path="/examples/form"><Business><FormExample /></Business></Route>
      <Route path="/examples/settings"><Business><SettingsExample /></Business></Route>
      <Route path="/examples/bookings" component={BookingsExample} />
      <Route path="/examples/profile" component={ProfileExample} />
      <Route path="/examples/landing" component={LandingExample} />
      <Route path="/examples/shop" component={ShopExample} />
      <Route path="/examples/login" component={LoginExample} />
    </Switch>
  );
}
