const day = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
const names = new Intl.ListFormat('pt-BR', { type: 'conjunction' })

export const list = (words: string[]) => names.format(words)

export const onDay = (iso: string) => {
  const text = day.format(new Date(iso))
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function howLongAgo(iso: string, now = new Date()) {
  const midnight = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const days = Math.round((midnight(now) - midnight(new Date(iso))) / 86_400_000)
  if (days <= 0) return 'hoje'
  if (days === 1) return 'ontem'
  return `há ${days} dias`
}
