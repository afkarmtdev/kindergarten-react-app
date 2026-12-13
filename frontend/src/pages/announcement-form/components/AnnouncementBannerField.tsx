import { useRef, useState } from 'react'
import { ImagePlus, Loader, Upload } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import { compressImage } from '@/lib/compressImage'
import { useT } from '@/hooks/useT'
import { secondaryButton } from '@/components/ui/styles'
import { ImageCropDialog } from '@/components/ui/ImageCropDialog'
import { BANNER_BUCKET, removeBanner } from '../bannerStorage'

interface AnnouncementBannerFieldProps {
  value: string
  /** The banner stored on the record. Never deleted here: the page removes it after a save */
  savedUrl: string
  onChange: (url: string) => void
  onUploadingChange: (uploading: boolean) => void
}

/**
 * Banner picker: crop to 16:9, compress, upload to announcement-banners.
 * A banner uploaded and then replaced or removed before saving is deleted at once; the saved
 * one stays until the record is saved without it, so Back and Discard leave the post intact.
 */
export function AnnouncementBannerField({
  value,
  savedUrl,
  onChange,
  onUploadingChange,
}: AnnouncementBannerFieldProps) {
  const t = useT()
  const inputRef = useRef<HTMLInputElement>(null)
  const [cropFile, setCropFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  const setBusy = (busy: boolean) => {
    setUploading(busy)
    onUploadingChange(busy)
  }

  const dropUnsaved = () => {
    if (value && value !== savedUrl) void removeBanner(value)
  }

  const upload = async (file: File) => {
    setError('')
    setBusy(true)
    const compressed = await compressImage(file)
    const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`
    const { error: uploadError } = await supabase.storage
      .from(BANNER_BUCKET)
      .upload(path, compressed, { upsert: false })

    if (uploadError) {
      setError(t('uploadFailed'))
      setBusy(false)
      return
    }

    dropUnsaved()
    onChange(supabase.storage.from(BANNER_BUCKET).getPublicUrl(path).data.publicUrl)
    setBusy(false)
  }

  return (
    <div className="sm:col-span-2 space-y-3">
      <div
        className={`w-full max-w-md aspect-video rounded-2xl overflow-hidden flex items-center justify-center ${
          value
            ? 'bg-gray-100 dark:bg-gray-800'
            : 'border-2 border-dashed border-gray-300 dark:border-gray-700 text-gray-400 dark:text-gray-500'
        }`}
      >
        {value ? (
          <img src={value} alt="" className="w-full h-full object-cover" />
        ) : (
          <ImagePlus size={32} />
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) setCropFile(file)
          }}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className={`${secondaryButton} h-9 px-4`}
        >
          {uploading ? <Loader size={16} className="animate-spin" /> : <Upload size={16} />}
          {uploading ? t('uploading') : value ? t('changeBanner') : t('uploadBanner')}
        </button>
        {value && !uploading && (
          <button
            type="button"
            onClick={() => {
              dropUnsaved()
              onChange('')
            }}
            className="h-9 px-3 text-sm font-extrabold text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
          >
            {t('announcementRemoveBanner')}
          </button>
        )}
      </div>
      {error && <p className="text-xs font-bold text-red-600 dark:text-red-400">{error}</p>}
      <ImageCropDialog
        file={cropFile}
        shape="banner"
        onCancel={() => setCropFile(null)}
        onConfirm={(f) => {
          setCropFile(null)
          void upload(f)
        }}
      />
    </div>
  )
}
