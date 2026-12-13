import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Download, Loader } from 'lucide-react'
import { toast } from 'sonner'
import { useT } from '@/hooks/useT'
import { useTablePrefsStore } from '@/store/tablePrefsStore'
import { downloadCsv, toCsv } from '@/lib/csv'
import { toolButton } from '@/components/ui/styles'
import { Bone } from '@/components/ui/Skeletons'
import { DeleteDialog } from '@/components/ui/DeleteDialog'
import { BulkBar } from './BulkBar'
import { ColumnsMenu } from './ColumnsMenu'
import { DensityToggle } from './DensityToggle'
import { MobileSortSelect } from './MobileSortSelect'
import { SortableHeader } from './SortableHeader'
import { TableCheckbox } from './TableCheckbox'
import { TableFooter } from './TableFooter'
import { TableSkeleton } from './TableSkeleton'
import type { Column, SortState } from './types'

export interface BulkContext {
  /** Selected ids; with "select all N" on, every matching row is fetched first */
  getIds: () => Promise<string[]>
  clear: () => void
}

interface DataTableProps<T extends { id: string }> {
  /** Key for remembered column choices and rows per page */
  tableId: string
  columns: Column<T>[]
  rows: T[]
  isLoading: boolean
  isFetching?: boolean
  sort: SortState
  onSortChange: (sort: SortState) => void
  page: number
  totalPages: number
  total: number
  limit: number
  onPageChange: (page: number) => void
  /** Status tabs above the toolbar */
  tabs?: ReactNode
  /** Search box and filter selects, left side of the toolbar */
  filters?: ReactNode
  /** Changes whenever filters or sort change; clears the selection */
  selectionKey: string
  rowActions?: (row: T) => ReactNode
  /** Stacked layout used below md instead of table columns */
  mobileRow: (row: T) => ReactNode
  /** Actions at the right of a phone row, where rowActions are not shown: usually a RowMenu */
  mobileActions?: (row: T) => ReactNode
  emptyState: ReactNode
  /** Every row matching the current filters. Enables Export and "select all N" */
  fetchAll?: () => Promise<T[]>
  /** CSV file name prefix, e.g. "students" */
  exportName?: string
  onBulkDelete?: (ids: string[]) => void
  /** Module-specific bulk actions, e.g. a Change status menu */
  bulkActions?: (ctx: BulkContext) => ReactNode

  // ── Per-module customisation (all optional) ───────────────────────────────
  /** Force the tick boxes on or off. Default: on when there is a bulk action or an export */
  selectable?: boolean
  /** Rows that cannot be ticked (a paid fee, a system role). They are skipped by select all */
  isRowSelectable?: (row: T) => boolean
  /** Extra buttons on the right of the toolbar, before Columns (a month picker, Print, Reorder) */
  toolbarActions?: ReactNode
  /** Hide the Columns menu or the density toggle for a table too small to need them */
  showColumnsMenu?: boolean
  showDensity?: boolean
  /** Whole row opens the record. Clicks on links, buttons and inputs inside the row are left alone */
  onRowClick?: (row: T) => void
  /** Extra classes for a row, e.g. dim a hidden or closed record */
  rowClassName?: (row: T) => string
  /** Totals or a note under the rows, above the pager */
  footer?: ReactNode
  /** False for a list that is not paged (one class, one day): no pager, no rows-per-page */
  paginated?: boolean
  /** Rows-per-page choices for this table */
  limitOptions?: number[]
}

/** True when the click landed on something that handles its own click. */
function isInteractive(target: EventTarget | null) {
  return (
    target instanceof Element &&
    target.closest('a, button, input, select, textarea, label') !== null
  )
}

export function DataTable<T extends { id: string }>({
  tableId,
  columns,
  rows,
  isLoading,
  isFetching = false,
  sort,
  onSortChange,
  page,
  totalPages,
  total,
  limit,
  onPageChange,
  tabs,
  filters,
  selectionKey,
  rowActions,
  mobileRow,
  mobileActions,
  emptyState,
  fetchAll,
  exportName,
  onBulkDelete,
  bulkActions,
  selectable: selectableProp,
  isRowSelectable,
  toolbarActions,
  showColumnsMenu = true,
  showDensity = true,
  onRowClick,
  rowClassName,
  footer,
  paginated = true,
  limitOptions,
}: DataTableProps<T>) {
  const t = useT()
  const compact = useTablePrefsStore((s) => s.density === 'compact')
  const storedHidden = useTablePrefsStore((s) => s.hidden[tableId])
  const setHidden = useTablePrefsStore((s) => s.setHidden)
  const setLimit = useTablePrefsStore((s) => s.setLimit)

  const hidden = useMemo(
    () => new Set(storedHidden ?? columns.filter((c) => c.defaultHidden).map((c) => c.id)),
    [storedHidden, columns]
  )
  const visible = columns.filter((c) => !hidden.has(c.id))

  // ── Selection ─────────────────────────────────────────────────────────────
  const selectable = selectableProp ?? Boolean(onBulkDelete || bulkActions || fetchAll)
  const canSelect = (row: T) => !isRowSelectable || isRowSelectable(row)
  const tickable = rows.filter(canSelect)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [allMatching, setAllMatching] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [exporting, setExporting] = useState(false)

  const clear = () => {
    setSelected(new Set())
    setAllMatching(false)
  }

  useEffect(() => {
    setSelected(new Set())
    setAllMatching(false)
  }, [selectionKey])

  // Keep only ids still on screen (after a page change or a delete)
  useEffect(() => {
    setSelected((prev) => {
      const onPage = new Set(rows.map((r) => r.id))
      const next = new Set([...prev].filter((id) => onPage.has(id)))
      return next.size === prev.size ? prev : next
    })
  }, [rows])

  const pageAll = tickable.length > 0 && tickable.every((r) => selected.has(r.id))
  const headerChecked = allMatching || pageAll
  const headerMixed = !headerChecked && rows.some((r) => selected.has(r.id))
  const count = allMatching ? total : selected.size

  const toggleAll = () =>
    headerChecked ? clear() : setSelected(new Set(tickable.map((r) => r.id)))

  // Functional update, so quick successive clicks never lose a tick
  const toggleRow = (id: string) => {
    setSelected((prev) => {
      const next = allMatching ? new Set(tickable.map((r) => r.id)) : new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
    setAllMatching(false)
  }

  const getIds = async () =>
    allMatching && fetchAll ? (await fetchAll()).filter(canSelect).map((r) => r.id) : [...selected]

  // ── Export ────────────────────────────────────────────────────────────────
  const exportRows = async (onlySelected: boolean) => {
    if (!fetchAll) return
    setExporting(true)
    try {
      const data =
        onlySelected && !allMatching ? rows.filter((r) => selected.has(r.id)) : await fetchAll()
      const csvColumns = columns.filter((c) => c.csv)
      const csv = toCsv(
        csvColumns.map((c) => c.header),
        data.map((r) => csvColumns.map((c) => c.csv?.(r)))
      )
      downloadCsv(`${exportName ?? tableId}-${new Date().toLocaleDateString('en-CA')}`, csv)
      toast.success(`Exported ${data.length} rows`)
    } catch {
      toast.error('Export failed. Please try again.')
    } finally {
      setExporting(false)
    }
  }

  const runBulkDelete = async () => {
    setConfirmDelete(false)
    if (!onBulkDelete) return
    try {
      const ids = await getIds()
      clear()
      onBulkDelete(ids)
    } catch {
      toast.error('Failed to load the selected records. Please try again.')
    }
  }

  const toggleColumn = (id: string) => {
    const next = new Set(hidden)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setHidden(tableId, [...next])
  }

  const exportIcon = exporting ? (
    <Loader size={16} className="animate-spin" />
  ) : (
    <Download size={16} />
  )

  const empty = !isLoading && rows.length === 0

  return (
    <div className="bg-white dark:bg-gray-900 rounded-2xl border-2 border-gray-200 dark:border-gray-800">
      {tabs}

      {count > 0 ? (
        <BulkBar
          count={count}
          total={total}
          allMatching={allMatching}
          canSelectAllMatching={
            // With rows that cannot be ticked the total would overstate what is selected
            Boolean(fetchAll) && !isRowSelectable && pageAll && total > rows.length
          }
          onSelectAllMatching={() => setAllMatching(true)}
          onClear={clear}
          onExport={fetchAll ? () => void exportRows(true) : undefined}
          exporting={exporting}
          onDelete={onBulkDelete ? () => setConfirmDelete(true) : undefined}
        >
          {bulkActions?.({ getIds, clear })}
        </BulkBar>
      ) : (
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-b border-gray-200 dark:border-gray-800 first:rounded-t-[22px]">
          {filters}
          <div className="flex md:hidden w-full gap-2">
            <MobileSortSelect columns={columns} sort={sort} onSort={onSortChange} />
            {toolbarActions}
            {fetchAll && (
              <button
                type="button"
                onClick={() => void exportRows(false)}
                disabled={exporting}
                aria-label={t('tableExport')}
                className={`${toolButton} px-2.5`}
              >
                {exportIcon}
              </button>
            )}
          </div>
          <div className="hidden md:flex ml-auto items-center gap-2">
            {toolbarActions}
            {showColumnsMenu && (
              <ColumnsMenu
                columns={columns}
                hidden={hidden}
                onToggle={toggleColumn}
                onReset={() => setHidden(tableId, null)}
              />
            )}
            {showDensity && <DensityToggle />}
            {fetchAll && (
              <button
                type="button"
                onClick={() => void exportRows(false)}
                disabled={exporting}
                className={toolButton}
              >
                {exportIcon}
                {t('tableExport')}
              </button>
            )}
          </div>
        </div>
      )}

      <div
        className={`transition-opacity duration-200 ${isFetching && !isLoading ? 'opacity-60' : ''}`}
      >
        {empty ? (
          emptyState
        ) : (
          <>
            {/* Desktop and tablet: real table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-800/40 border-b border-gray-200 dark:border-gray-800">
                    {selectable && (
                      <th scope="col" className="w-12 pl-4 pr-1">
                        <TableCheckbox
                          checked={headerChecked}
                          indeterminate={headerMixed}
                          onChange={toggleAll}
                          label={t('tableSelectAll')}
                        />
                      </th>
                    )}
                    {visible.map((c) => (
                      <SortableHeader key={c.id} column={c} sort={sort} onSort={onSortChange} />
                    ))}
                    {rowActions && (
                      <th scope="col" className="w-px pr-4">
                        <span className="sr-only">{t('tableActions')}</span>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <TableSkeleton
                      rows={Math.min(limit, 10)}
                      cols={visible.length}
                      selectable={selectable}
                      hasActions={Boolean(rowActions)}
                    />
                  ) : (
                    rows.map((row) => {
                      const on = allMatching || selected.has(row.id)
                      return (
                        <tr
                          key={row.id}
                          onClick={
                            onRowClick
                              ? (e) => {
                                  if (!isInteractive(e.target)) onRowClick(row)
                                }
                              : undefined
                          }
                          className={`group border-t border-gray-100 dark:border-gray-800 first:border-t-0 transition-colors ${
                            on
                              ? 'bg-wash-peach/60 dark:bg-kinder-orange/10'
                              : 'hover:bg-gray-50 dark:hover:bg-gray-800/40'
                          } ${onRowClick ? 'cursor-pointer' : ''} ${rowClassName?.(row) ?? ''}`}
                        >
                          {selectable && (
                            <td
                              className={`pl-4 pr-1 ${on ? 'shadow-[inset_3px_0_0_0_#FF6B35]' : ''}`}
                            >
                              {canSelect(row) && (
                                <TableCheckbox
                                  checked={on}
                                  onChange={() => toggleRow(row.id)}
                                  label={t('tableSelectRow')}
                                />
                              )}
                            </td>
                          )}
                          {visible.map((c) => (
                            <td
                              key={c.id}
                              className={`px-3 ${compact ? 'py-1.5' : 'py-3'} ${
                                c.wrap ? 'whitespace-normal break-words' : 'whitespace-nowrap'
                              } ${
                                c.align === 'right'
                                  ? 'text-right'
                                  : c.align === 'center'
                                    ? 'text-center'
                                    : ''
                              } ${c.width ?? ''} ${c.className ?? ''}`}
                            >
                              {c.cell(row, { compact })}
                            </td>
                          ))}
                          {rowActions && (
                            <td className="pr-4 pl-2 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-0.5 opacity-70 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                                {rowActions(row)}
                              </div>
                            </td>
                          )}
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Phone: stacked rows */}
            <ul className="md:hidden">
              {isLoading
                ? Array.from({ length: 6 }).map((_, i) => (
                    <li
                      key={i}
                      className="flex items-center gap-3 px-4 py-3 border-t border-gray-100 dark:border-gray-800 first:border-t-0"
                    >
                      <Bone className="w-10 h-10 rounded-xl shrink-0" />
                      <div className="flex-1 space-y-2">
                        <Bone className="h-3.5 w-2/3" />
                        <Bone className="h-3 w-1/2" />
                      </div>
                    </li>
                  ))
                : rows.map((row) => {
                    const on = allMatching || selected.has(row.id)
                    return (
                      <li
                        key={row.id}
                        onClick={
                          onRowClick
                            ? (e) => {
                                if (!isInteractive(e.target)) onRowClick(row)
                              }
                            : undefined
                        }
                        className={`flex items-start gap-3 px-4 py-3 border-t border-gray-100 dark:border-gray-800 first:border-t-0 ${
                          on
                            ? 'bg-wash-peach/60 dark:bg-kinder-orange/10 shadow-[inset_3px_0_0_0_#FF6B35]'
                            : ''
                        } ${onRowClick ? 'cursor-pointer' : ''} ${rowClassName?.(row) ?? ''}`}
                      >
                        {selectable && (
                          <div className="pt-2.5 w-5 shrink-0">
                            {canSelect(row) && (
                              <TableCheckbox
                                checked={on}
                                onChange={() => toggleRow(row.id)}
                                label={t('tableSelectRow')}
                              />
                            )}
                          </div>
                        )}
                        <div className="flex-1 min-w-0">{mobileRow(row)}</div>
                        {mobileActions && (
                          <div className="shrink-0 -mr-2 pt-1">{mobileActions(row)}</div>
                        )}
                      </li>
                    )
                  })}
            </ul>
          </>
        )}
      </div>

      {footer && !empty && (
        <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-800 text-sm">
          {footer}
        </div>
      )}

      {paginated && total > 0 && (
        <TableFooter
          limitOptions={limitOptions}
          page={page}
          totalPages={totalPages}
          total={total}
          limit={limit}
          rowCount={rows.length}
          onPageChange={onPageChange}
          onLimitChange={(n) => {
            setLimit(tableId, n)
            onPageChange(1)
          }}
        />
      )}

      <DeleteDialog
        show={confirmDelete}
        itemName={t('tableNRecords', { n: count })}
        onConfirm={() => void runBulkDelete()}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  )
}
