import { ageInYears } from '@/lib/utils'
import { useT } from '@/hooks/useT'
import { inputClass } from '@/components/ui/styles'
import { FormSection } from '@/components/ui/entry/FormSection'
import { FormField } from '@/components/ui/entry/FormField'
import { SegmentedControl } from '@/components/ui/entry/SegmentedControl'
import { StudentPhotoField } from '@/pages/student-form/components/StudentPhotoField'
import { localToday, type EnrolStepProps } from '../enrolForm'

interface ChildStepProps extends EnrolStepProps {
  /** The age the enquiry gave, shown until a birth date is entered */
  inquiryAge?: number | null
  onUploadingChange: (uploading: boolean) => void
}

export function ChildStep({ form, errors, set, inquiryAge, onUploadingChange }: ChildStepProps) {
  const t = useT()
  const age = ageInYears(form.date_of_birth)
  const err = (key: keyof typeof errors) => (errors[key] ? t(errors[key]) : undefined)

  const dobHelp =
    age !== null
      ? t('ageYearsOld', { n: age })
      : inquiryAge
        ? t('enrolInquiryAge', { n: inquiryAge })
        : undefined

  return (
    <FormSection id="enrol-step" title={t('enrolStepChild')} description={t('enrolChildHelp')}>
      <FormField wide label={t('fullName')} htmlFor="full_name" required error={err('full_name')}>
        <input
          id="full_name"
          type="text"
          value={form.full_name}
          onChange={(e) => set('full_name', e.target.value)}
          placeholder="Ahmad bin Abdullah"
          autoComplete="off"
          className={inputClass(!!errors.full_name)}
        />
      </FormField>
      <FormField
        label={t('dateOfBirth')}
        htmlFor="date_of_birth"
        required
        error={err('date_of_birth')}
        help={dobHelp}
      >
        <input
          id="date_of_birth"
          type="date"
          value={form.date_of_birth}
          max={localToday()}
          onChange={(e) => set('date_of_birth', e.target.value)}
          className={`${inputClass(!!errors.date_of_birth)} dark:[color-scheme:dark]`}
        />
      </FormField>
      <FormField label={t('gender')} required error={err('gender')}>
        <SegmentedControl
          label={t('gender')}
          options={[
            { value: 'female', label: t('girl') },
            { value: 'male', label: t('boy') },
          ]}
          value={form.gender}
          onChange={(v) => set('gender', v === 'male' ? 'male' : 'female')}
          invalid={!!errors.gender}
        />
      </FormField>
      <FormField wide label={t('photo')}>
        <StudentPhotoField
          value={form.photo_url}
          onChange={(url) => set('photo_url', url)}
          onUploadingChange={onUploadingChange}
        />
      </FormField>
    </FormSection>
  )
}
