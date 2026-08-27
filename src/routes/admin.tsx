import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { ExternalLink, FolderGit2, Loader2, LogOut, Mail, Settings } from "lucide-react";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Toaster } from "@/components/ui/sonner";

export const Route = createFileRoute("/admin")({
  component: AdminLayout,
});

function AdminLayout() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    const supabase = getSupabase();
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => sub.subscription.unsubscribe();
  }, []);

  return (
    <div className="admin-theme min-h-screen">
      {!isSupabaseConfigured ? (
        <SetupNotice />
      ) : loading ? (
        <Centered>
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </Centered>
      ) : !session ? (
        <LoginScreen />
      ) : (
        <>
          <TopBar email={session.user.email ?? ""} />
          <main className="mx-auto max-w-6xl px-6 py-8">
            <Outlet />
          </main>
        </>
      )}
      <Toaster position="bottom-right" theme="dark" />
    </div>
  );
}

function TopBar({ email }: { email: string }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const items = [
    { to: "/admin", label: "Projects", Icon: FolderGit2, exact: true },
    { to: "/admin/messages", label: "Messages", Icon: Mail, exact: false },
    { to: "/admin/settings", label: "Settings", Icon: Settings, exact: false },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-6 pt-4">
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-foreground text-[11px] font-semibold text-background">
          RS
        </div>
        <span className="text-sm font-medium">Portfolio</span>
        <span className="rounded-md border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
          Admin
        </span>

        <div className="flex-1" />

        <span className="hidden text-xs text-muted-foreground sm:block">{email}</span>
        <Button variant="ghost" size="sm" asChild>
          <a href="/" target="_blank" rel="noreferrer">
            View site
            <ExternalLink />
          </a>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Sign out"
          onClick={() => getSupabase().auth.signOut()}
        >
          <LogOut />
        </Button>
      </div>

      {/* Underlined tabs, Vercel-style */}
      <nav className="mx-auto flex max-w-6xl gap-1 px-6">
        {items.map((item) => {
          const active = item.exact ? pathname === item.to : pathname.startsWith(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`relative flex items-center gap-2 px-3 py-3 text-sm transition-colors ${
                active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <item.Icon className="h-4 w-4" />
              {item.label}
              {active && (
                <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-foreground" />
              )}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}

function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error: signInError } = await getSupabase().auth.signInWithPassword({ email, password });
    if (signInError) setError(signInError.message);
    setBusy(false);
  };

  return (
    <Centered>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-foreground text-xs font-semibold text-background">
            RS
          </div>
          <CardTitle>Sign in</CardTitle>
          <CardDescription>Manage your portfolio content.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="username"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <Button type="submit" className="w-full" disabled={busy}>
              {busy && <Loader2 className="animate-spin" />}
              Continue
            </Button>
          </form>
        </CardContent>
      </Card>
    </Centered>
  );
}

function SetupNotice() {
  return (
    <Centered>
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle>Supabase isn't connected</CardTitle>
          <CardDescription>
            The dashboard needs a database before it can do anything.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            Create a free Supabase project, run <Code>supabase/schema.sql</Code> in the SQL editor,
            then copy <Code>.env.example</Code> to <Code>.env.local</Code> and fill in your project
            URL and anon key.
          </p>
          <p>
            The full walkthrough is in <Code>DASHBOARD_SETUP.md</Code>.
          </p>
        </CardContent>
      </Card>
    </Centered>
  );
}

function Code({ children }: { children: React.ReactNode }) {
  return (
    <code className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[12px] text-foreground">
      {children}
    </code>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="grid min-h-screen place-items-center px-6">{children}</div>;
}
