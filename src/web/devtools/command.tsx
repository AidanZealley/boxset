import { useState } from 'react'
import { z } from 'zod'
import { areas, type Hint, overlays, SLOTS } from '../../core/display.ts'
import { inputSchema } from '../../core/panel.ts'
import type { Command } from '../../core/reduce.ts'
import { panelKinds, panels } from '../../panels/index.ts'
import { Button } from '@/components/ui/button.tsx'
import { Input } from '@/components/ui/input.tsx'
import { Label } from '@/components/ui/label.tsx'
import { Textarea } from '@/components/ui/textarea.tsx'
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select.tsx'
import { useDisplay } from '@/lib/display.ts'
import {
  type Fields,
  type JsonSchema,
  paramsOf,
  SchemaForm,
} from './schema-form.tsx'
import { send } from './server.ts'

/** Each kind's input schema, as the Familiar sees it in `show_panel`. */
const schemas = new Map<string, JsonSchema>(
  panels.map((panel) => [
    panel.kind,
    z.toJSONSchema(inputSchema(panel)) as JsonSchema,
  ]),
)

type Type = Command['type']

/** Builds any command and sends it to the server's store. */
export function CommandBuilder() {
  const display = useDisplay((state) => state.display)
  const ids = display?.panels.map((panel) => panel.id).toReversed() ?? []
  const timerIds = display?.timers.map((timer) => timer.id) ?? []

  const [type, setType] = useState<Type>('show')
  const [kind, setKind] = useState<string>(panels[0].kind)
  const [fields, setFields] = useState<Fields>({})
  const [id, setId] = useState('')
  const [area, setArea] = useState('')
  const [size, setSize] = useState('')
  const [panel, setPanel] = useState('')
  const [seconds, setSeconds] = useState('')
  const [title, setTitle] = useState('')
  const [timer, setTimer] = useState('')
  const [slot, setSlot] = useState('1')
  const [name, setName] = useState('')
  const [fill, setFill] = useState('')
  const [show, setShow] = useState<string>(overlays[0])
  const [outcome, setOutcome] = useState<
    { ok: true } | { ok: false; error: string } | null
  >(null)

  const schema = schemas.get(kind)!
  const hint: Hint = {
    ...(area && { area: area as Hint['area'] }),
    ...(size && { size: size as Hint['size'] }),
  }
  const target = panel || ids[0] || ''
  const optionalSeconds = seconds.trim() ? { seconds: Number(seconds) } : {}
  const commands: Record<Type, () => Command> = {
    show: () => ({
      type: 'show',
      kind,
      params: paramsOf(schema, fields),
      ...(id.trim() && { id: id.trim() }),
      ...(Object.keys(hint).length > 0 && { hint }),
    }),
    remove: () => ({ type: 'remove', panel: target }),
    focus: () => ({
      type: 'focus',
      panel: panel === '-' ? null : target,
      ...optionalSeconds,
    }),
    'set-timer': () => ({
      type: 'set-timer',
      seconds: Number(seconds),
      ...(id.trim() && { id: id.trim() }),
      ...(title.trim() && { title: title.trim() }),
    }),
    'cancel-timer': () => ({
      type: 'cancel-timer',
      timer: timer || timerIds[0] || '',
    }),
    save: () => ({
      type: 'save',
      slot: Number(slot),
      ...(name.trim() && { name: name.trim() }),
    }),
    load: () => ({
      type: 'load',
      slot: /^\d+$/.test(slot) ? Number(slot) : slot,
      ...(fill.trim() && { fill: parseFill(fill) }),
    }),
    overlay: () => ({
      type: 'overlay',
      show: show === '-' ? null : (show as (typeof overlays)[number]),
      ...optionalSeconds,
    }),
    expire: () => ({ type: 'expire' }),
  }
  const command = commands[type]()

  const submit = async () => {
    const error = await send(command)
    setOutcome(error ? { ok: false, error } : { ok: true })
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Command">
          <NativeSelect
            className="w-full"
            value={type}
            onChange={(event) => {
              setType(event.target.value as Type)
              setOutcome(null)
            }}
          >
            {(Object.keys(commands) as Type[]).map((value) => (
              <NativeSelectOption key={value} value={value}>
                {value}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        {type === 'show' && (
          <Field label="Kind">
            <NativeSelect
              className="w-full"
              value={kind}
              onChange={(event) => {
                setKind(event.target.value)
                setFields({})
              }}
            >
              {panels.map((panel) => (
                <NativeSelectOption key={panel.kind} value={panel.kind}>
                  {panel.kind}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
        )}
        {(type === 'remove' || type === 'focus') && (
          <Field label="Panel">
            <NativeSelect
              className="w-full"
              value={panel || target}
              onChange={(event) => setPanel(event.target.value)}
            >
              {type === 'focus' && (
                <NativeSelectOption value="-">none (clear)</NativeSelectOption>
              )}
              {ids.map((value) => (
                <NativeSelectOption key={value} value={value}>
                  {value}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
        )}
      </div>

      {type === 'show' && (
        <>
          <p className="text-xs text-muted-foreground">
            {panelKinds.get(kind)?.description}
          </p>
          <SchemaForm schema={schema} fields={fields} onChange={setFields} />
          <div className="grid grid-cols-3 gap-3">
            <Field label="Id">
              <Input
                value={id}
                placeholder="new"
                onChange={(event) => setId(event.target.value)}
              />
            </Field>
            <Field label="Hint area">
              <NativeSelect
                className="w-full"
                value={area}
                onChange={(event) => setArea(event.target.value)}
              >
                <NativeSelectOption value="">—</NativeSelectOption>
                {areas.map((value) => (
                  <NativeSelectOption key={value} value={value}>
                    {value}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Hint size">
              <NativeSelect
                className="w-full"
                value={size}
                onChange={(event) => setSize(event.target.value)}
              >
                <NativeSelectOption value="">—</NativeSelectOption>
                <NativeSelectOption value="big">big</NativeSelectOption>
                <NativeSelectOption value="small">small</NativeSelectOption>
              </NativeSelect>
            </Field>
          </div>
        </>
      )}

      {type === 'focus' && panel !== '-' && (
        <Field label="Seconds (optional)">
          <Input
            type="number"
            min={1}
            max={86_400}
            value={seconds}
            placeholder="until cleared"
            onChange={(event) => setSeconds(event.target.value)}
          />
        </Field>
      )}

      {type === 'set-timer' && (
        <div className="grid grid-cols-3 gap-3">
          <Field label="Seconds">
            <Input
              type="number"
              min={1}
              max={86_400}
              value={seconds}
              onChange={(event) => setSeconds(event.target.value)}
            />
          </Field>
          <Field label="Title">
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </Field>
          <Field label="Id">
            <Input
              value={id}
              placeholder="new"
              onChange={(event) => setId(event.target.value)}
            />
          </Field>
        </div>
      )}

      {type === 'cancel-timer' && (
        <Field label="Timer">
          <NativeSelect
            className="w-full"
            value={timer || timerIds[0] || ''}
            onChange={(event) => setTimer(event.target.value)}
          >
            {timerIds.map((value) => (
              <NativeSelectOption key={value} value={value}>
                {value}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      )}

      {(type === 'save' || type === 'load') && (
        <div className="grid grid-cols-2 gap-3">
          <Field label={type === 'load' ? 'Slot (number or name)' : 'Slot'}>
            {type === 'save' ? (
              <NativeSelect
                className="w-full"
                value={slot}
                onChange={(event) => setSlot(event.target.value)}
              >
                {Array.from({ length: SLOTS }, (_, i) => String(i + 1)).map(
                  (value) => (
                    <NativeSelectOption key={value} value={value}>
                      {value}
                    </NativeSelectOption>
                  ),
                )}
              </NativeSelect>
            ) : (
              <Input
                value={slot}
                onChange={(event) => setSlot(event.target.value)}
              />
            )}
          </Field>
          {type === 'save' && (
            <Field label="Name (optional)">
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
          )}
        </div>
      )}

      {type === 'load' && (
        <Field label="Fill (optional JSON, params by panel id)">
          <Textarea
            className="font-mono text-xs"
            value={fill}
            placeholder={'{ "text-1": { "body": "…" } }'}
            onChange={(event) => setFill(event.target.value)}
          />
        </Field>
      )}

      {type === 'overlay' && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Show">
            <NativeSelect
              className="w-full"
              value={show}
              onChange={(event) => setShow(event.target.value)}
            >
              {overlays.map((value) => (
                <NativeSelectOption key={value} value={value}>
                  {value}
                </NativeSelectOption>
              ))}
              <NativeSelectOption value="-">none (dismiss)</NativeSelectOption>
            </NativeSelect>
          </Field>
          {show !== '-' && (
            <Field label="Seconds (optional)">
              <Input
                type="number"
                min={1}
                max={86_400}
                value={seconds}
                placeholder="until dismissed"
                onChange={(event) => setSeconds(event.target.value)}
              />
            </Field>
          )}
        </div>
      )}

      <pre className="overflow-x-auto rounded-lg bg-muted p-2 text-xs">
        {JSON.stringify(command, null, 2)}
      </pre>

      <div className="flex items-center gap-3">
        <Button type="submit">Send</Button>
        {outcome && (
          <p
            role="status"
            className={
              outcome.ok
                ? 'text-sm text-muted-foreground'
                : 'text-sm text-destructive'
            }
          >
            {outcome.ok ? 'Applied.' : outcome.error}
          </p>
        )}
      </div>
    </form>
  )
}

/** The fill JSON as typed; left as text when it isn't JSON yet, for the server to refuse. */
function parseFill(text: string): Record<string, unknown> {
  try {
    return JSON.parse(text) as Record<string, unknown>
  } catch {
    return { '(not JSON)': text }
  }
}

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <Label className="min-w-0 flex-col items-stretch gap-1.5">
      {label}
      {children}
    </Label>
  )
}
