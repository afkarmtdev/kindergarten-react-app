import { createPortal } from 'react-dom'
import { ExternalLink, X } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { useSignedUrl } from '@/hooks/useSignedUrl'
import { secondaryButton } from '@/components/ui/styles'
import type { FeeRecord } from '@/types'

/** The payment proof a parent or the office attached to a fee record (image or PDF) */
export function FeeProofDialog({ record, onClose }: { record: FeeRecord; onClose: () => void }) {
  const t = useT()
  const url = useSignedUrl('payment-proofs', record.payment_proof_url)
  const isPdf = record.payment_proof_url?.toLowerCase().endsWith('.pdf')

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label={t('feeViewProof')}
        className="relative w-full max-w-2xl bg-white dark:bg-gray-900 rounded-3xl border-2 border-gray-200 dark:border-gray-800 p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 pb-3">
          <h2 className="font-fun font-bold text-lg text-gray-900 dark:text-white truncate">
            {t('feeViewProof')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="w-9 h-9 shrink-0 rounded-xl inline-flex items-center justify-center text-gray-400 dark:text-gray-500 hover:text-gray-800 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>
        {!url ? (
          <div className="h-64 rounded-2xl bg-gray-100 dark:bg-gray-800 animate-shimmer" />
        ) : isPdf ? (
          <div className="py-10 text-center">
            <a href={url} target="_blank" rel="noopener noreferrer" className={secondaryButton}>
              <ExternalLink size={16} />
              {t('feeOpenProofPdf')}
            </a>
          </div>
        ) : (
          <img
            src={url}
            alt={t('feeViewProof')}
            className="mx-auto max-w-full max-h-[70vh] rounded-2xl"
          />
        )}
      </div>
    </div>,
    document.body
  )
}
