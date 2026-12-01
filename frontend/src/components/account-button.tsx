"use client";

import Link from "next/link";
import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth, useQuery } from "convex/react";
import { Lightbulb, LogIn, UserRound } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

/** Links to the idea board and your profile, and Google sign-in, for the top bar */
export function AccountButton() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const me = useQuery(api.users.me);
  const { signIn } = useAuthActions();
  const name = me?.name ?? me?.email ?? null;

  // With the sign-in button beside it, phones only have room for the icon
  const ideas = (iconOnPhones = false) => (
    <Link
      href="/ideer"
      title="Ideer"
      className="flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-muted-foreground hover:bg-muted/70 hover:text-foreground"
    >
      <Lightbulb className="size-3.5" />
      <span className={iconOnPhones ? "max-md:sr-only" : undefined}>Ideer</span>
    </Link>
  );

  if (isLoading || (isAuthenticated && me === undefined)) {
    return (
      <div className="flex items-center gap-1">
        {ideas()}
        <Badge variant="outline">Laster…</Badge>
      </div>
    );
  }
  if (!name) {
    return (
      <div className="flex items-center gap-1">
        {ideas(true)}
        <Button type="button" size="sm" onClick={() => void signIn("google")}>
          <LogIn className="size-3.5" />
          <span className="md:hidden">Logg inn</span>
          <span className="hidden md:inline">Logg inn med Google</span>
        </Button>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1">
      {ideas()}
      <Link
        href="/profil"
        title="Profil"
        aria-label={`Profil: ${name}`}
        className="ml-1 flex items-center gap-2 rounded-full p-0.5 text-sm md:pr-2.5 text-muted-foreground hover:bg-muted/70 hover:text-foreground"
      >
        {me?.image ? (
          // Pictures come from Google or Convex storage, so a plain img is simplest
          // eslint-disable-next-line @next/next/no-img-element
          <img src={me.image} alt="" className="size-7 rounded-full border border-border/70 object-cover" />
        ) : (
          <span className="flex size-7 items-center justify-center rounded-full bg-muted">
            <UserRound className="size-3.5" />
          </span>
        )}
        {/* Only the picture on phones, to keep the top row short */}
        <span className="hidden max-w-32 truncate md:inline">
          {name}
          {me?.isAdmin ? " · admin" : ""}
        </span>
      </Link>
    </div>
  );
}
