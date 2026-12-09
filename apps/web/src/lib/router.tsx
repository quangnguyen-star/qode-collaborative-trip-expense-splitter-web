// The one place the app shell touches the router. Each devfab starter has its own copy of
// this file (wouter here, Next.js or React Router elsewhere); everything in
// components/layout imports from it, so the shell is the same code in every starter.
import { Link as WouterLink, useLocation } from "wouter";
import type { ComponentProps } from "react";

export function Link({ href, ...props }: ComponentProps<"a"> & { href: string }) {
  return <WouterLink href={href} {...props} />;
}

export function usePathname(): string {
  const [location] = useLocation();
  return location;
}
