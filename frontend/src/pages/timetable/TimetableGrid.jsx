import React from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function TimetableGrid({
  schedule,
  editable = false,
  onEditCell,
  onClearCell,
}) {
  if (!schedule || schedule.length === 0) return null

  const daysOrder = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
  const days = schedule
    .map((d) => d.day)
    .sort((a, b) => daysOrder.indexOf(a) - daysOrder.indexOf(b))

  const maxPeriods = Math.max(
    ...schedule.map((d) => d.periods?.length || 0),
    0
  )

  const getPeriod = (dayName, index) => {
    const day = schedule.find((d) => d.day === dayName)
    return day?.periods?.[index]
  }

  return (
    <div className="w-full overflow-x-auto pb-6">
      <div className="min-w-[800px] rounded-xl border-2 border-dashed border-border bg-card p-4 md:p-6 shadow-sm relative">
        
        {/* Notebook spiral decoration */}
        <div className="absolute top-0 left-0 right-0 h-4 flex justify-around -mt-2 px-4 pointer-events-none">
          {Array.from({ length: 30 }).map((_, i) => (
            <div key={i} className="w-3 h-6 rounded-full border border-muted-foreground/30 bg-background" />
          ))}
        </div>

        <table className="w-full table-fixed border-collapse">
          <thead>
            <tr>
              <th className="w-20 p-3 text-left font-semibold text-muted-foreground border-b-2 border-border">
                Day
              </th>
              {Array.from({ length: maxPeriods }).map((_, i) => (
                <th
                  key={i}
                  className="p-3 text-center font-semibold text-muted-foreground border-b-2 border-border text-sm"
                >
                  Period {i + 1}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map((day) => (
              <tr key={day} className="border-b border-border/50 last:border-0 group">
                <td className="p-3 font-medium text-sm align-top group-hover:bg-muted/30 transition-colors">
                  {day.slice(0, 3)}
                </td>
                {Array.from({ length: maxPeriods }).map((_, i) => {
                  const period = getPeriod(day, i)

                  // No period defined at all (empty slot)
                  if (!period) {
                    return (
                      <td key={i} className="p-1 align-top group-hover:bg-muted/10">
                        {editable ? (
                          <button
                            type="button"
                            onClick={() => onEditCell?.(day, i, null)}
                            className="w-full h-full min-h-[60px] rounded-md border border-dashed border-border/30 hover:border-primary/50 hover:bg-muted/30 transition-colors flex items-center justify-center text-xs text-muted-foreground"
                          >
                            + Add
                          </button>
                        ) : (
                          <div className="h-full min-h-[60px] rounded-md border border-dashed border-border/30" />
                        )}
                      </td>
                    )
                  }

                  const isBreak = period.type === 'break' || period.type === 'lunch'
                  const isFree = period.type === 'free'
                  const isClass = period.type === 'class' || (!period.type && period.subject)

                  // A cell is editable if the user has permission AND it's not a break/lunch
                  const isEditable = editable && !isBreak

                  return (
                    <td key={i} className="p-1 align-top group-hover:bg-muted/10 transition-colors">
                      <div className="relative h-full">
                        <button
                          type="button"
                          disabled={!isEditable}
                          onClick={() => isEditable && onEditCell?.(day, i, period)}
                          className={cn(
                            'w-full h-full min-h-[60px] rounded-md p-2 flex flex-col justify-center transition-all text-left',
                            isBreak
                              ? 'bg-emerald-100 border-2 border-emerald-300 dark:bg-emerald-900/40 dark:border-emerald-700 cursor-default'
                              : isFree
                                ? 'bg-muted/40 border border-dashed border-border/60 hover:border-primary/40'
                                : 'bg-background border border-border/50 shadow-sm',
                            isEditable && 'hover:ring-2 hover:ring-primary/30 hover:shadow-md cursor-pointer'
                          )}
                        >
                          {isBreak ? (
                            <div className="text-center space-y-1">
                              <p className="text-[10px] font-bold text-emerald-800 dark:text-emerald-200 uppercase tracking-wider">
                                {period.label || 'Break'}
                              </p>
                              <p className="text-[10px] text-emerald-700/70 dark:text-emerald-300/70">
                                {period.startTime} - {period.endTime}
                              </p>
                            </div>
                          ) : isFree ? (
                            <div className="text-center space-y-1 text-muted-foreground">
                              <p className="text-xs font-semibold">Free</p>
                              <p className="text-[10px] opacity-70">
                                {period.startTime} - {period.endTime}
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <p className="text-xs font-semibold leading-tight line-clamp-2">
                                {period.subject?.name || 'Subject'}
                              </p>
                              <p className="text-[10px] text-muted-foreground truncate">
                                {period.teacher?.name || '—'}
                              </p>
                              <p className="text-[10px] text-muted-foreground/70">
                                {period.startTime} - {period.endTime}
                              </p>
                            </div>
                          )}
                        </button>

                        {/* Clear button (X) — only on class periods when admin is editing */}
                        {editable && isClass && onClearCell && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              onClearCell(day, i)
                            }}
                            className="absolute top-1 right-1 h-5 w-5 rounded-full bg-destructive/10 text-destructive hover:bg-destructive hover:text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                            title="Clear this period"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}