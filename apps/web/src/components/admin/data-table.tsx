import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/shared/empty-state";
import type { ReactNode } from "react";
export type DataColumn<T> = { key: string; header: string; cell: (row: T) => ReactNode };
export function DataTable<T>({ columns, rows, getRowKey, emptyMessage = "No records yet" }: { columns: DataColumn<T>[]; rows: T[]; getRowKey: (row: T) => string; emptyMessage?: string }) {
  if (!rows.length) return <EmptyState title={emptyMessage} />;
  return <Table><TableHeader><TableRow>{columns.map(column => <TableHead scope="col" key={column.key}>{column.header}</TableHead>)}</TableRow></TableHeader><TableBody>{rows.map(row => <TableRow key={getRowKey(row)}>{columns.map(column => <TableCell key={column.key}>{column.cell(row)}</TableCell>)}</TableRow>)}</TableBody></Table>;
}
