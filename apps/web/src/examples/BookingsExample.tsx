import { CalendarPlus, Clock, MapPin } from "lucide-react";
import { TopNavLayout } from "@/components/layout/top-nav-layout";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { consumerNav, sampleUser } from "./routes";

// EXAMPLE (top-bar layout): a consumer app screen. One main action, tabs for the two
// views people switch between, and a list of Items rather than a table: on a phone a
// person reads cards, not columns.
const upcoming = [
  { id: "b1", day: "Thu", date: "4", month: "Dec", title: "Vinyasa flow", time: "07:00 to 08:00", where: "Room 2, with Mai" },
  { id: "b2", day: "Sat", date: "6", month: "Dec", title: "Pilates mat", time: "09:30 to 10:15", where: "Room 1, with Jonas" },
  { id: "b3", day: "Tue", date: "9", month: "Dec", title: "Yin and breath", time: "19:00 to 20:15", where: "Room 2, with Mai" },
];

export default function BookingsExample() {
  return (
    <TopNavLayout items={consumerNav} user={sampleUser}>
      <PageHeader title="Your bookings" description="Three classes this week." actions={<Button><CalendarPlus /> Book a class</Button>} />
      <Tabs defaultValue="upcoming">
        <TabsList>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="past">Past</TabsTrigger>
        </TabsList>
        <TabsContent value="upcoming" className="mt-4">
          <ItemGroup className="gap-3">
            {upcoming.map((b) => (
              <Item key={b.id} variant="outline">
                <ItemMedia className="flex w-14 flex-col items-center rounded-md bg-muted py-1.5 text-center">
                  <span className="text-xs text-muted-foreground">{b.day}</span>
                  <span className="text-xl leading-none font-semibold">{b.date}</span>
                  <span className="text-xs text-muted-foreground">{b.month}</span>
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{b.title}</ItemTitle>
                  <ItemDescription className="flex flex-wrap gap-x-4 gap-y-1">
                    <span className="inline-flex items-center gap-1"><Clock className="size-3.5" /> {b.time}</span>
                    <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" /> {b.where}</span>
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Button variant="outline" size="sm">Cancel</Button>
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        </TabsContent>
        <TabsContent value="past" className="mt-4">
          <EmptyState title="No past classes yet" description="Classes you attend show up here, with a link to book them again." />
        </TabsContent>
      </Tabs>
    </TopNavLayout>
  );
}
