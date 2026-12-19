import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { parseOwnBirthDate } from '@/lib/birth-date'
import { formatDateInputValue } from '@/lib/utils'

// Texte libre plutôt qu'un calendrier : celui-ci s'ouvre sur aujourd'hui, et
// plusieurs personnes ont validé la date du jour.
export function BirthDateField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const parsed = value.length === 10 ? parseOwnBirthDate(value) : null
  const error = parsed && 'error' in parsed ? parsed.error : null

  return (
    <div className="space-y-2">
      <Label htmlFor="dateOfBirth">Votre date de naissance</Label>
      <Input
        id="dateOfBirth"
        type="text"
        inputMode="numeric"
        placeholder="ex. 14/07/1985"
        autoComplete="off"
        maxLength={10}
        value={value}
        onChange={(e) => onChange(formatDateInputValue(e.target.value, value))}
        aria-describedby="dateOfBirthHelp"
        aria-invalid={!!error}
        required
      />
      <p id="dateOfBirthHelp" aria-live="polite" className={error ? 'text-sm text-red-600' : 'text-sm text-muted-foreground'}>
        {error ??
          (parsed && 'age' in parsed
            ? `Vous avez ${parsed.age} ans.`
            : 'Le jour où vous êtes né(e), pas la date d’aujourd’hui : jour / mois / année.')}
      </p>
    </div>
  )
}
