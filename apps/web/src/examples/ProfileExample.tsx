import { Bell, ChevronRight, CreditCard, LogOut } from "lucide-react";
import { TopNavLayout } from "@/components/layout/top-nav-layout";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Item, ItemActions, ItemContent, ItemGroup, ItemMedia, ItemSeparator, ItemTitle } from "@/components/ui/item";
import { consumerNav, sampleUser } from "./routes";

// EXAMPLE (top-bar layout): a profile screen. Who you are, a short menu of rows that each
// open one thing, and sign-out set apart at the bottom.
const rows = [
  { icon: CreditCard, title: "Class pass and payments", note: "6 classes left" },
  { icon: Bell, title: "Reminders", note: "Text, day before" },
];

export default function ProfileExample() {
  return (
    <TopNavLayout items={consumerNav} user={sampleUser}>
      <div className="mx-auto max-w-xl space-y-6">
        <div className="flex items-center gap-4">
          <Avatar className="size-14"><AvatarFallback>LP</AvatarFallback></Avatar>
          <div>
            <h1 className="text-xl font-semibold">Lan Pham</h1>
            <p className="text-muted-foreground">Member since March 2026</p>
          </div>
        </div>
        <Card className="py-2">
          <CardContent className="px-2">
            <ItemGroup>
              {rows.map((r, i) => (
                <div key={r.title}>
                  {i > 0 ? <ItemSeparator /> : null}
                  <Item asChild>
                    <button type="button" className="w-full text-left">
                      <ItemMedia variant="icon"><r.icon /></ItemMedia>
                      <ItemContent>
                        <ItemTitle>{r.title}</ItemTitle>
                      </ItemContent>
                      <ItemActions className="text-sm text-muted-foreground">
                        {r.note} <ChevronRight className="size-4" />
                      </ItemActions>
                    </button>
                  </Item>
                </div>
              ))}
            </ItemGroup>
          </CardContent>
        </Card>
        <Button variant="outline" className="w-full"><LogOut /> Sign out</Button>
      </div>
    </TopNavLayout>
  );
}
