import { formatDate, formatMoney } from "@/lib/format";
import { useQuery } from "@tanstack/react-query";
import { MoreHorizontal, Plus, Search, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Link } from "@/lib/router";
import { customers, sampleQuery } from "./data";
import { StatusBadge } from "./status-badge";

// EXAMPLE: a list page. Header with one primary action, a toolbar (search + filter),
// a table inside a Card, and the three non-data states. Copy this shape for any list.
export default function ListExample() {
  const query = useQuery({ queryKey: ["example-customers"], queryFn: sampleQuery(customers) });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");

  const rows = useMemo(
    () =>
      (query.data ?? []).filter(
        (c) =>
          (status === "all" || c.status === status) &&
          `${c.name} ${c.email}`.toLowerCase().includes(search.toLowerCase()),
      ),
    [query.data, search, status],
  );

  return (
    <>
      <PageHeader
        title="Customers"
        description="Everyone with an account, their plan and what they pay."
        actions={
          <Button>
            <Plus /> Add customer
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <InputGroup className="sm:max-w-xs">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            placeholder="Search name or email"
            aria-label="Search customers"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </InputGroup>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="sm:w-40" aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="trial">Trial</SelectItem>
            <SelectItem value="paused">Paused</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {query.isPending ? (
        <LoadingState label="Loading customers" />
      ) : query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title={query.data.length === 0 ? "No customers yet" : "No customers match"}
          description={
            query.data.length === 0
              ? "Customers appear here when they sign up or you add one."
              : "Try a different name or status."
          }
          action={
            query.data.length === 0 ? (
              <Button>
                <Plus /> Add customer
              </Button>
            ) : (
              <Button variant="outline" onClick={() => { setSearch(""); setStatus("all"); }}>
                Clear filters
              </Button>
            )
          }
        />
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Customer</TableHead>
                <TableHead className="hidden sm:table-cell">Plan</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden text-right md:table-cell">Seats</TableHead>
                <TableHead className="text-right">MRR</TableHead>
                <TableHead className="hidden lg:table-cell">Joined</TableHead>
                <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="pl-4">
                    <Link href={`/examples/list/${c.id}`} className="font-medium hover:underline">
                      {c.name}
                    </Link>
                    <div className="text-sm text-muted-foreground">{c.email}</div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">{c.plan}</TableCell>
                  <TableCell><StatusBadge status={c.status} /></TableCell>
                  <TableCell className="hidden text-right tabular-nums md:table-cell">{c.seats}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(c.mrr)}</TableCell>
                  <TableCell className="hidden text-muted-foreground lg:table-cell">{formatDate(c.joined)}</TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label={`Actions for ${c.name}`}>
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <Link href={`/examples/list/${c.id}`}>View</Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem>Edit</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive">Delete</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </>
  );
}
