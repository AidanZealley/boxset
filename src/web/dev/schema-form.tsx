import { Input } from '@/components/ui/input.tsx'
import { Label } from '@/components/ui/label.tsx'
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select.tsx'
import { Textarea } from '@/components/ui/textarea.tsx'

/** The part of JSON Schema a panel kind's params use. */
export type JsonSchema = {
  type?: string
  description?: string
  enum?: unknown[]
  minimum?: number
  maximum?: number
  items?: JsonSchema
  properties?: Record<string, JsonSchema>
  required?: string[]
}

/** How a field is edited, and how its text becomes a value. */
const editorOf = (schema: JsonSchema) =>
  schema.enum
    ? 'enum'
    : schema.type === 'string'
      ? 'text'
      : schema.type === 'number' || schema.type === 'integer'
        ? 'number'
        : schema.type === 'array' && schema.items?.type === 'string'
          ? 'lines'
          : 'json'

/** Each field's text, as typed. Values are derived from it when sending. */
export type Fields = Record<string, string>

/**
 * The params `fields` describe. Empty fields are left out, so the reducer
 * reports a missing required one in its own words.
 */
export function paramsOf(schema: JsonSchema, fields: Fields) {
  const params: Record<string, unknown> = {}
  for (const [name, property] of Object.entries(schema.properties ?? {})) {
    const text = fields[name] ?? ''
    if (text.trim() === '') {
      continue
    }
    switch (editorOf(property)) {
      case 'number':
        params[name] = Number(text)
        break
      case 'lines':
        params[name] = text.split('\n').filter((line) => line.trim())
        break
      case 'json':
        try {
          params[name] = JSON.parse(text)
        } catch {
          params[name] = text
        }
        break
      default:
        params[name] = text
    }
  }
  return params
}

/** A form for an object schema's properties, one field each. */
export function SchemaForm({
  schema,
  fields,
  onChange,
}: {
  schema: JsonSchema
  fields: Fields
  onChange: (fields: Fields) => void
}) {
  return (
    <div className="flex flex-col gap-3">
      {Object.entries(schema.properties ?? {}).map(([name, property]) => {
        const id = `param-${name}`
        const value = fields[name] ?? ''
        const set = (text: string) => onChange({ ...fields, [name]: text })
        const editor = editorOf(property)
        const required = schema.required?.includes(name)
        return (
          <div key={name} className="flex flex-col gap-1.5">
            <Label htmlFor={id}>
              {name}
              <span className="font-normal text-muted-foreground">
                {editor === 'lines' ? 'one per line' : editor}
                {!required && ', optional'}
              </span>
            </Label>
            {editor === 'enum' ? (
              <NativeSelect
                className="w-full"
                id={id}
                value={value}
                onChange={(event) => set(event.target.value)}
              >
                <NativeSelectOption value="">—</NativeSelectOption>
                {property.enum!.map((option) => (
                  <NativeSelectOption
                    key={String(option)}
                    value={String(option)}
                  >
                    {String(option)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            ) : editor === 'number' ? (
              <Input
                id={id}
                type="number"
                min={property.minimum}
                max={property.maximum}
                value={value}
                onChange={(event) => set(event.target.value)}
              />
            ) : (
              <Textarea
                id={id}
                className="min-h-0"
                rows={editor === 'text' ? 1 : 3}
                value={value}
                placeholder={editor === 'json' ? 'JSON' : undefined}
                onChange={(event) => set(event.target.value)}
              />
            )}
            {property.description && (
              <p className="text-xs text-muted-foreground">
                {property.description}
              </p>
            )}
          </div>
        )
      })}
    </div>
  )
}
