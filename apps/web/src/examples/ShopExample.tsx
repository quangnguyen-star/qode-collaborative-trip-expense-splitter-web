import { formatMoney } from "@/lib/format";
import { Dumbbell, Footprints, Package, ShoppingBag, Shirt, Star } from "lucide-react";
import { useState } from "react";
import { Section, SiteLayout } from "@/components/layout/site-layout";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { toast } from "sonner";

import { siteNav } from "./routes";

// EXAMPLE (website layout): a shop. Category filter, then a responsive grid of product
// cards (image, name, rating, price, one action). Real products use real photos in the
// AspectRatio box; the icons here stand in for them.
const products = [
  { id: "p1", name: "Cork yoga block", cat: "Equipment", price: 18, rating: 4.8, icon: Package },
  { id: "p2", name: "Travel mat, 4 mm", cat: "Equipment", price: 64, rating: 4.6, icon: Dumbbell },
  { id: "p3", name: "Studio tee", cat: "Clothing", price: 32, rating: 4.4, icon: Shirt },
  { id: "p4", name: "Grip socks, 2 pairs", cat: "Clothing", price: 16, rating: 4.7, icon: Footprints },
  { id: "p5", name: "Canvas tote", cat: "Accessories", price: 22, rating: 4.9, icon: ShoppingBag },
  { id: "p6", name: "Resistance band set", cat: "Equipment", price: 29, rating: 4.5, icon: Dumbbell },
];

export default function ShopExample() {
  const [cat, setCat] = useState("All");
  const shown = products.filter((p) => cat === "All" || p.cat === cat);
  return (
    <SiteLayout links={siteNav} actions={<Button variant="outline"><ShoppingBag /> Cart</Button>}>
      <Section className="py-10 md:py-12">
        <h1 className="text-3xl font-semibold tracking-tight">Shop</h1>
        <p className="mt-1 text-muted-foreground">Gear our teachers use in class.</p>
        <ToggleGroup
          type="single"
          variant="outline"
          value={cat}
          onValueChange={(v) => v && setCat(v)}
          className="mt-6 flex-wrap"
          aria-label="Category"
        >
          {["All", "Equipment", "Clothing", "Accessories"].map((c) => (
            <ToggleGroupItem key={c} value={c} className="px-4">{c}</ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((p) => (
            <Card key={p.id} className="gap-0 overflow-hidden py-0">
              <AspectRatio ratio={4 / 3} className="flex items-center justify-center bg-muted">
                <p.icon className="size-12 text-muted-foreground" aria-hidden />
              </AspectRatio>
              <CardContent className="space-y-1 pt-4">
                <h3 className="font-medium">{p.name}</h3>
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Star className="size-4 fill-warning text-warning" aria-hidden /> {p.rating}
                </div>
              </CardContent>
              <CardFooter className="flex items-center justify-between py-4">
                <span className="text-lg font-semibold tabular-nums">{formatMoney(p.price)}</span>
                <Button size="sm" onClick={() => toast.success(`${p.name} added to cart`)}>Add to cart</Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </Section>
    </SiteLayout>
  );
}
