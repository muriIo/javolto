const files = import.meta.glob<string>('/assets/**/*.webp', { eager: true, query: '?url', import: 'default' })

/** The address of a picture named in a pack. */
export const art = (name: string) => files[`/assets/${name}`] ?? ''
