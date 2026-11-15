import { useRef, useState } from 'react'
import { ImagePlus, Loader, Upload } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import { compressImage } from '@/lib/compressImage'
import { useT } from '@/hooks/useT'
import { secondaryButton } from '@/components/ui/styles'
import { ImageCropDialog } from '@/components/ui/ImageCropDialog'

const BUCKET = 'student-photos'

interface StudentPhotoFieldProps {
  value: string
  onChange: (url: string) => void
  onUploadingChange: (uploading: boolean) => void
}

/** Photo picker: crop to a square, compress, upload to student-photos */
export function StudentPhotoField({ value, onChange, onUploadingChange }: StudentPhotoFieldProps) {
  const t = useT()
  const inputRef = useRef<HTMLInputElement>(null)
  const [cropFile, setCropFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  const setBusy = (busy: boolean) => {
    setUploading(busy)
    onUploadingChange(busy)
  }

  const upload = async (file: File) => {
    setError('')
    setBusy(true)
    const compressed = await compressImage(file)
    const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`
    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(path, compressed, { upsert: false })

    if (uploadError) {
      setError(t('uploadFailed'))
      setBusy(false)
      return
    }

    // Replacing a photo removes the old file from storage
    const oldPath = value ? value.split(`/${BUCKET}/`)[1] : ''
    if (oldPath) await supabase.storage.from(BUCKET).remove([oldPath])

    onChange(supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl)
    setBusy(false)
  }

  return (
    <div className="sm:col-span-2">
      <div className="flex items-center gap-5">
        <div
          className={`w-24 h-24 rounded-2xl shrink-0 overflow-hidden flex items-center justify-center ${
            value
              ? 'bg-gray-100 dark:bg-gray-800'
              : 'border-2 border-dashed border-gray-300 dark:border-gray-700 text-gray-400 dark:text-gray-500'
          }`}
        >
          {value ? (
            <img src={value} alt="" className="w-full h-full object-cover" />
          ) : (
            <ImagePlus size={28} />
          )}
        </div>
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
              {uploading ? t('uploading') : value ? t('changePhoto') : t('uploadPhoto')}
            </button>
            {value && !uploading && (
              <button
                type="button"
                onClick={() => onChange('')}
                className="h-9 px-3 text-sm font-extrabold text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
              >
                {t('removePhoto')}
              </button>
            )}
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">{t('photoCropHelp')}</p>
          {error && <p className="text-xs font-bold text-red-600 dark:text-red-400">{error}</p>}
        </div>
      </div>
      <ImageCropDialog
        file={cropFile}
        shape="square"
        onCancel={() => setCropFile(null)}
        onConfirm={(f) => {
          setCropFile(null)
          void upload(f)
        }}
      />
    </div>
  )
}
