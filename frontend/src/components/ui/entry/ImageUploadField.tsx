import { useRef, useState } from 'react'
import { ImagePlus, Loader, Upload } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import { compressImage } from '@/lib/compressImage'
import { removeStorageFile } from '@/lib/storageFiles'
import type { CropShape } from '@/lib/cropImage'
import { useT } from '@/hooks/useT'
import { secondaryButton } from '@/components/ui/styles'
import { ImageCropDialog } from '@/components/ui/ImageCropDialog'

interface ImageUploadFieldProps {
  /** Public Storage bucket the image goes to */
  bucket: string
  /** Crop frame; also sets the preview: wide shapes above the buttons, small ones beside */
  shape: CropShape
  value: string
  /** The image stored on the record. Never deleted here: the page removes it after a save */
  savedUrl: string
  onChange: (url: string) => void
  onUploadingChange: (uploading: boolean) => void
  /** Button labels; default to the photo wording */
  uploadLabel?: string
  changeLabel?: string
  removeLabel?: string
  /** Line under the buttons, e.g. the crop hint */
  help?: string
  /** Marks the empty frame red, e.g. a required image that is missing. The message comes
   *  from the FormField the page wraps this in */
  invalid?: boolean
  /** false hides Remove, for a record that cannot exist without its image (Change still works) */
  removable?: boolean
}

const PREVIEW: Record<CropShape, string> = {
  banner: 'w-full max-w-md aspect-video rounded-2xl',
  landscape: 'w-full max-w-sm aspect-[4/3] rounded-2xl',
  square: 'w-24 h-24 rounded-2xl',
  round: 'w-24 h-24 rounded-full',
}

/**
 * Image picker for an entry page: crop, compress, upload, show the result.
 * An image uploaded and then replaced or removed before saving is deleted at once; the saved
 * one stays until the record is saved without it (the page calls removeStorageFile then), so
 * Back and Discard always leave the record's image intact.
 */
export function ImageUploadField({
  bucket,
  shape,
  value,
  savedUrl,
  onChange,
  onUploadingChange,
  uploadLabel,
  changeLabel,
  removeLabel,
  help,
  invalid = false,
  removable = true,
}: ImageUploadFieldProps) {
  const t = useT()
  const inputRef = useRef<HTMLInputElement>(null)
  const [cropFile, setCropFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const wide = shape === 'banner' || shape === 'landscape'

  const setBusy = (busy: boolean) => {
    setUploading(busy)
    onUploadingChange(busy)
  }

  const dropUnsaved = () => {
    if (value && value !== savedUrl) void removeStorageFile(bucket, value)
  }

  const upload = async (file: File) => {
    setError('')
    setBusy(true)
    const compressed = await compressImage(file)
    const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`
    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(path, compressed, { upsert: false })

    if (uploadError) {
      setError(t('uploadFailed'))
      setBusy(false)
      return
    }

    dropUnsaved()
    onChange(supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl)
    setBusy(false)
  }

  const preview = (
    <div
      className={`${PREVIEW[shape]} shrink-0 overflow-hidden flex items-center justify-center ${
        value
          ? 'bg-gray-100 dark:bg-gray-800'
          : `border-2 border-dashed text-gray-400 dark:text-gray-500 ${
              invalid
                ? 'border-red-400 dark:border-red-500'
                : 'border-gray-300 dark:border-gray-700'
            }`
      }`}
    >
      {value ? (
        <img src={value} alt="" className="w-full h-full object-cover" />
      ) : (
        <ImagePlus size={wide ? 32 : 28} />
      )}
    </div>
  )

  const controls = (
    <div className="space-y-2 min-w-0">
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
          {uploading
            ? t('uploading')
            : value
              ? (changeLabel ?? t('changePhoto'))
              : (uploadLabel ?? t('uploadPhoto'))}
        </button>
        {value && !uploading && removable && (
          <button
            type="button"
            onClick={() => {
              dropUnsaved()
              onChange('')
            }}
            className="h-9 px-3 text-sm font-extrabold text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
          >
            {removeLabel ?? t('removePhoto')}
          </button>
        )}
      </div>
      {help && <p className="text-xs text-gray-500 dark:text-gray-400">{help}</p>}
      {error && <p className="text-xs font-bold text-red-600 dark:text-red-400">{error}</p>}
    </div>
  )

  return (
    <div className="sm:col-span-2">
      {wide ? (
        <div className="space-y-3">
          {preview}
          {controls}
        </div>
      ) : (
        <div className="flex items-center gap-5">
          {preview}
          {controls}
        </div>
      )}
      <ImageCropDialog
        file={cropFile}
        shape={shape}
        onCancel={() => setCropFile(null)}
        onConfirm={(f) => {
          setCropFile(null)
          void upload(f)
        }}
      />
    </div>
  )
}
