import type { ReactNode } from 'react';
import { EmptyState } from '@somba/ui-web';

export function DataTable({
  headers,
  children,
  empty,
  emptyLabel,
}: {
  headers: string[];
  children: ReactNode;
  empty: boolean;
  emptyLabel: string;
}): JSX.Element {
  return (
    <div className="mt-4 overflow-x-auto rounded-lg border border-line bg-surface">
      {empty ? (
        <EmptyState title={emptyLabel} />
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-bg text-left text-muted">
              {headers.map((h) => (
                <th key={h} className="px-3 py-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">{children}</tbody>
        </table>
      )}
    </div>
  );
}
