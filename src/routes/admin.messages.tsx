import { createFileRoute } from "@tanstack/react-router";
import { Mail } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/admin/messages")({
  component: Messages,
});

function Messages() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Messages</h1>
        <p className="mt-1 text-sm text-muted-foreground">Enquiries from your contact form.</p>
      </div>

      <Card>
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-secondary">
            <Mail className="h-5 w-5 text-muted-foreground" />
          </div>
          <CardTitle>Not built yet</CardTitle>
          <CardDescription>
            The contact form on your portfolio currently discards submissions — it shows a success
            message without sending or storing anything.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          <p>
            Next step is to save submissions to Supabase and list them here, with read/unread status
            and an email reply link.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
