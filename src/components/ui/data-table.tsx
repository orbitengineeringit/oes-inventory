import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState, useMemo, useCallback } from 'react';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface Column<T> {
  key: string;
  header: string;
  render?: (item: T) => React.ReactNode;
  className?: string;
  hideOnMobile?: boolean;
}

interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  searchPlaceholder?: string;
  searchKeys?: string[];
  isLoading?: boolean;
  emptyMessage?: string;
  pageSize?: number;
  className?: string;
  onRowClick?: (item: T) => void;
}

export function DataTable<T extends Record<string, any>>({
  data,
  columns,
  searchPlaceholder = 'Search...',
  searchKeys = [],
  isLoading = false,
  emptyMessage = 'No data found',
  pageSize = 10,
  className,
  onRowClick,
}: DataTableProps<T>) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // Debounced search via useMemo on the data
  const filteredData = useMemo(() => {
    if (!search.trim()) return data;
    const query = search.toLowerCase().trim();

    return data.filter((item) => {
      if (searchKeys.length > 0) {
        return searchKeys.some((key) => {
          const keys = key.split('.');
          let value: any = item;
          for (const k of keys) {
            value = value?.[k];
          }
          if (value === null || value === undefined) return false;
          if (typeof value === 'string') return value.toLowerCase().includes(query);
          if (typeof value === 'number') return value.toString().includes(query);
          if (Array.isArray(value)) {
            return value.some(v => typeof v === 'string' && v.toLowerCase().includes(query));
          }
          return false;
        });
      }
      const searchAllValues = (obj: any): boolean => {
        for (const value of Object.values(obj)) {
          if (value === null || value === undefined) continue;
          if (typeof value === 'string' && value.toLowerCase().includes(query)) return true;
          if (typeof value === 'number' && value.toString().includes(query)) return true;
          if (typeof value === 'object' && !Array.isArray(value)) {
            if (searchAllValues(value)) return true;
          }
        }
        return false;
      };
      return searchAllValues(item);
    });
  }, [data, search, searchKeys]);

  const totalPages = Math.ceil(filteredData.length / pageSize);
  const paginatedData = useMemo(
    () => filteredData.slice((page - 1) * pageSize, page * pageSize),
    [filteredData, page, pageSize]
  );

  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setPage(1);
  }, []);

  return (
    <div className={cn("space-y-4", className)}>
      {/* Search */}
      <div className="relative w-full sm:max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder={searchPlaceholder}
          value={search}
          onChange={handleSearchChange}
          className="pl-9"
        />
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden shadow-sm hover:shadow-md transition-shadow">
        <ScrollArea className="w-full">
          <div className="md:min-w-[600px]">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/60 hover:bg-muted/60 border-b-2 border-border">
                  {columns.map((col) => (
                    <TableHead
                      key={col.key}
                      className={`${col.className || ''} ${col.hideOnMobile ? 'hidden md:table-cell' : ''} whitespace-nowrap text-xs font-bold uppercase tracking-wider text-muted-foreground`}
                    >
                      {col.header}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 6 }).map((_, rowIdx) => (
                    <TableRow key={`skel-${rowIdx}`} className="animate-pulse">
                      {columns.map((col) => (
                        <TableCell
                          key={col.key}
                          className={`${col.className || ''} ${col.hideOnMobile ? 'hidden md:table-cell' : ''}`}
                        >
                          <Skeleton className="h-4 w-full max-w-[120px] rounded-md" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : paginatedData.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={columns.length} className="h-32 text-center text-muted-foreground">
                      <div className="flex flex-col items-center gap-2 py-8">
                        <Search className="h-8 w-8 text-muted-foreground/50" />
                        <p className="font-medium">{emptyMessage}</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedData.map((item, index) => (
                    <TableRow
                      key={index}
                      className={cn("hover:bg-primary/5 transition-colors border-b border-border/50 last:border-b-0", onRowClick && "cursor-pointer")}
                      onClick={() => onRowClick?.(item)}
                    >
                      {columns.map((col) => (
                        <TableCell
                          key={col.key}
                          className={`${col.className || ''} ${col.hideOnMobile ? 'hidden md:table-cell' : ''} py-3`}
                        >
                          {col.render ? col.render(item) : item[col.key]}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-2 pb-2">
          <p className="text-xs text-muted-foreground text-center sm:text-left">
            Showing <span className="font-semibold text-foreground">{((page - 1) * pageSize) + 1}–{Math.min(page * pageSize, filteredData.length)}</span> of <span className="font-semibold text-foreground">{filteredData.length}</span>
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="h-8 w-8 p-0"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            {/* Page number buttons */}
            {Array.from({ length: Math.min(totalPages, 5) }).map((_, i) => {
              let pageNum: number;
              if (totalPages <= 5) {
                pageNum = i + 1;
              } else if (page <= 3) {
                pageNum = i + 1;
              } else if (page >= totalPages - 2) {
                pageNum = totalPages - 4 + i;
              } else {
                pageNum = page - 2 + i;
              }
              return (
                <Button
                  key={pageNum}
                  variant={page === pageNum ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setPage(pageNum)}
                  className="h-8 w-8 p-0 text-xs"
                >
                  {pageNum}
                </Button>
              );
            })}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="h-8 w-8 p-0"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
