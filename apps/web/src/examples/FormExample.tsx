import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";

// EXAMPLE: a form. Zod schema = the rules, react-hook-form = the state, Field = the layout
// (label above, help text, error below). Errors show after the user leaves a field or submits.
const schema = z.object({
  name: z.string().min(2, "Enter at least 2 characters."),
  email: z.string().email("Enter a valid email address."),
  plan: z.enum(["Starter", "Team", "Business"], { message: "Choose a plan." }),
  notes: z.string().max(280, "Keep notes under 280 characters.").optional(),
  invite: z.boolean(),
});
type Values = z.infer<typeof schema>;

export default function FormExample() {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: { name: "", email: "", notes: "", invite: true },
  });

  async function onSubmit(values: Values) {
    await new Promise((r) => setTimeout(r, 600)); // stands in for the API call
    toast.success(`${values.name} was added`, { description: `Plan: ${values.plan}` });
    form.reset();
  }

  const { errors, isSubmitting } = form.formState;
  return (
    <>
      <PageHeader title="Add customer" description="Create an account and, if you like, send the invite now." />
      <Card className="max-w-2xl">
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <CardContent>
            <FieldGroup>
              <div className="grid gap-6 sm:grid-cols-2">
                <Field data-invalid={!!errors.name}>
                  <FieldLabel htmlFor="name">Full name</FieldLabel>
                  <Input id="name" autoComplete="name" aria-invalid={!!errors.name} {...form.register("name")} />
                  <FieldError errors={[errors.name]} />
                </Field>
                <Field data-invalid={!!errors.email}>
                  <FieldLabel htmlFor="email">Email</FieldLabel>
                  <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...form.register("email")} />
                  <FieldError errors={[errors.email]} />
                </Field>
              </div>
              <Field data-invalid={!!errors.plan}>
                <FieldLabel htmlFor="plan">Plan</FieldLabel>
                <Controller
                  control={form.control}
                  name="plan"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="plan" className="sm:w-60" aria-invalid={!!errors.plan} onBlur={field.onBlur}>
                        <SelectValue placeholder="Choose a plan" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Starter">Starter, up to 3 seats</SelectItem>
                        <SelectItem value="Team">Team, up to 20 seats</SelectItem>
                        <SelectItem value="Business">Business, unlimited</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError errors={[errors.plan]} />
              </Field>
              <Field data-invalid={!!errors.notes}>
                <FieldLabel htmlFor="notes">Notes</FieldLabel>
                <Textarea id="notes" rows={3} aria-invalid={!!errors.notes} {...form.register("notes")} />
                <FieldDescription>Only your team sees these.</FieldDescription>
                <FieldError errors={[errors.notes]} />
              </Field>
              <Controller
                control={form.control}
                name="invite"
                render={({ field }) => (
                  <Field orientation="horizontal">
                    <Checkbox id="invite" checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} />
                    <FieldLabel htmlFor="invite" className="font-normal">Email the invite now</FieldLabel>
                  </Field>
                )}
              />
            </FieldGroup>
          </CardContent>
          <CardFooter className="mt-6 justify-end gap-2 border-t pt-6">
            <Button type="button" variant="outline" onClick={() => form.reset()}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? <Spinner /> : null} Add customer
            </Button>
          </CardFooter>
        </form>
      </Card>
    </>
  );
}
