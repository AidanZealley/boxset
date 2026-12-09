import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs.tsx'
import { CallLog } from './calls.tsx'
import { ClockControl } from './clock.tsx'
import { CommandBuilder } from './command.tsx'
import { LayoutDebug } from './layout.tsx'
import { useDev } from './server.ts'

/** The dev tools' tabs, the same on `/dev` and in the TV's overlay. */
export function DevTools() {
  const status = useDev((state) => state.status)
  const calls = useDev((state) => state.snapshot?.calls.length ?? 0)
  return (
    <div className="flex flex-col gap-3">
      {status === 'closed' && (
        <p className="rounded-lg bg-destructive/10 p-2 text-sm text-destructive">
          The server isn’t in dev mode. Run it with <code>pnpm dev</code> (or
          set <code>BOXSET_DEV=1</code>).
        </p>
      )}
      <Tabs defaultValue="command">
        <TabsList className="w-full">
          <TabsTrigger value="command">Command</TabsTrigger>
          <TabsTrigger value="calls">
            Calls{calls ? ` (${calls})` : ''}
          </TabsTrigger>
          <TabsTrigger value="layout">Layout</TabsTrigger>
          <TabsTrigger value="clock">Clock</TabsTrigger>
        </TabsList>
        <TabsContent value="command" className="pt-3">
          <CommandBuilder />
        </TabsContent>
        <TabsContent value="calls" className="pt-3">
          <CallLog />
        </TabsContent>
        <TabsContent value="layout" className="pt-3">
          <LayoutDebug />
        </TabsContent>
        <TabsContent value="clock" className="pt-3">
          <ClockControl />
        </TabsContent>
      </Tabs>
    </div>
  )
}
