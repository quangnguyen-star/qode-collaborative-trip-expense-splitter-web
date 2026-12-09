import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

// EXAMPLE: a settings page. Tabs for areas, one Card per group, a Save button per Card.
// Toggles are a row: text on the left, Switch on the right.
const notices = [
  { id: "n-signup", label: "New sign-ups", help: "An email when someone creates an account.", on: true },
  { id: "n-billing", label: "Failed payments", help: "An email when a card is declined.", on: true },
  { id: "n-weekly", label: "Weekly summary", help: "Every Monday at 9:00.", on: false },
];

export default function SettingsExample() {
  return (
    <>
      <PageHeader title="Settings" description="Your workspace and how we contact you." />
      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
        </TabsList>
        <TabsContent value="general" className="mt-4">
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle>Workspace</CardTitle>
              <CardDescription>Shown on invoices and invitation emails.</CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="ws-name">Workspace name</FieldLabel>
                  <Input id="ws-name" defaultValue="Hoa Lan Studio" />
                </Field>
                <Field>
                  <FieldLabel htmlFor="ws-email">Billing email</FieldLabel>
                  <Input id="ws-email" type="email" defaultValue="billing@hoalanstudio.vn" />
                </Field>
              </FieldGroup>
            </CardContent>
            <CardFooter className="justify-end border-t pt-6">
              <Button onClick={() => toast.success("Workspace saved")}>Save</Button>
            </CardFooter>
          </Card>
        </TabsContent>
        <TabsContent value="notifications" className="mt-4">
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle>Email notifications</CardTitle>
              <CardDescription>Choose what lands in your inbox.</CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                {notices.map((n, i) => (
                  <div key={n.id} className="contents">
                    {i > 0 ? <FieldSeparator /> : null}
                    <Field orientation="horizontal">
                      <FieldContent>
                        <FieldLabel htmlFor={n.id}>{n.label}</FieldLabel>
                        <FieldDescription>{n.help}</FieldDescription>
                      </FieldContent>
                      <Switch id={n.id} defaultChecked={n.on} />
                    </Field>
                  </div>
                ))}
              </FieldGroup>
            </CardContent>
            <CardFooter className="justify-end border-t pt-6">
              <Button onClick={() => toast.success("Notification settings saved")}>Save</Button>
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}
