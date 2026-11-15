import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { toast } from 'sonner'

type ListCache = { data: { id: string }[]; meta?: { total?: number } }

function isListCache(value: unknown): value is ListCache {
  return (
    typeof value === 'object' && value !== null && Array.isArray((value as { data?: unknown }).data)
  )
}

interface Options {
  /** Prefix of every list query to update, e.g. ['students'] */
  queryKey: QueryKey
  remove: (ids: string[]) => Promise<unknown>
  successMessage: (count: number) => string
  errorMessage: string
  /** Other caches to refresh afterwards, e.g. a public list */
  alsoInvalidate?: QueryKey[]
}

/**
 * Optimistic delete for one or many rows: drops them from every cached list page at once,
 * restores the snapshot on error, and refetches when done (the CLAUDE.md delete pattern).
 */
export function useOptimisticRemove({
  queryKey,
  remove,
  successMessage,
  errorMessage,
  alsoInvalidate = [],
}: Options) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: remove,
    onMutate: async (ids: string[]) => {
      await queryClient.cancelQueries({ queryKey })
      const snapshot = queryClient.getQueriesData({ queryKey })
      const gone = new Set(ids)
      queryClient.setQueriesData({ queryKey }, (old: unknown) => {
        if (!isListCache(old)) return old
        const data = old.data.filter((row) => !gone.has(row.id))
        const removed = old.data.length - data.length
        return {
          ...old,
          data,
          meta: { ...old.meta, total: Math.max(0, (old.meta?.total ?? removed) - removed) },
        }
      })
      return { snapshot }
    },
    onSuccess: (_res, ids) => {
      toast.success(successMessage(ids.length))
    },
    onError: (_err, _ids, ctx) => {
      ctx?.snapshot.forEach(([key, data]) => queryClient.setQueryData(key, data))
      toast.error(errorMessage)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey })
      alsoInvalidate.forEach((key) => queryClient.invalidateQueries({ queryKey: key }))
    },
  })
}
