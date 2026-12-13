// Shared class strings for the admin list pages and entry pages (corporate Warm Storybook).

export const primaryButton =
  'inline-flex items-center justify-center gap-2 h-10 px-5 rounded-full bg-kinder-orange text-white text-sm font-extrabold shadow-[0_6px_16px_-6px_rgba(255,107,53,0.55)] hover:brightness-105 transition disabled:opacity-60 disabled:pointer-events-none whitespace-nowrap'

export const secondaryButton =
  'inline-flex items-center justify-center gap-2 h-10 px-5 rounded-full bg-white dark:bg-gray-900 border-2 border-gray-200 dark:border-gray-800 text-sm font-extrabold text-gray-700 dark:text-gray-200 hover:border-gray-300 dark:hover:border-gray-700 transition-colors disabled:opacity-60 disabled:pointer-events-none whitespace-nowrap'

/** Toolbar control: filter selects, Columns, Export */
export const toolButton =
  'h-9 inline-flex items-center gap-1.5 px-3 rounded-xl border-2 border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm font-bold text-gray-700 dark:text-gray-200 hover:border-gray-300 dark:hover:border-gray-600 transition-colors whitespace-nowrap disabled:opacity-60 focus:outline-none focus-visible:border-kinder-orange focus-visible:ring-4 focus-visible:ring-kinder-orange/15'

/** Border of a toolbar control while its panel is open */
export const toolButtonOpen = 'border-kinder-orange dark:border-kinder-orange'

/** Small text action in a toolbar: Clear filters, All months */
export const toolLink =
  'h-9 px-2 text-xs font-extrabold text-gray-500 dark:text-gray-400 hover:text-ink-peach transition-colors whitespace-nowrap'

/** Icon-only row action (view, edit, delete) */
export const rowActionButton =
  'w-8 h-8 rounded-lg inline-flex items-center justify-center text-gray-400 dark:text-gray-500 hover:text-gray-800 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-kinder-orange/40'

/** Height a floating panel adds around its items: p-2 and border-2, top and bottom */
export const PANEL_CHROME = 20

/** Menu and select panel, rendered on the body; useFloatingPanel gives its position.
 * Its padding and border add PANEL_CHROME pixels to the height of the items inside */
export const floatingPanel =
  'fixed z-40 bg-white dark:bg-gray-900 rounded-2xl border-2 border-gray-200 dark:border-gray-800 shadow-xl p-2 overflow-y-auto overscroll-contain focus:outline-none'

/** One choice in a menu or select panel */
export const menuItem =
  'w-full min-h-10 flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-bold text-left text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors'

/** A red menu choice, for Delete */
export const menuItemDanger =
  'w-full min-h-10 flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-bold text-left text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors'

/** Small uppercase heading used in menus, table headers and side panels */
export const eyebrow =
  'text-[11px] font-extrabold uppercase tracking-wider text-gray-500 dark:text-gray-400'

export function inputClass(invalid = false) {
  return `w-full h-10 px-3.5 rounded-xl border-2 ${
    invalid ? 'border-red-400 dark:border-red-500/70' : 'border-gray-200 dark:border-gray-700'
  } bg-white dark:bg-gray-950 text-sm font-semibold text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 placeholder:font-normal focus:outline-none focus:border-kinder-orange dark:focus:border-kinder-orange focus:ring-4 focus:ring-kinder-orange/15 transition-colors disabled:opacity-60`
}

/** Action button inside the dark bulk-selection bar */
export const bulkButton =
  'h-9 px-3 rounded-xl text-sm font-bold inline-flex items-center gap-1.5 hover:bg-white/10 transition-colors disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40'

/** Icon-only Delete row action */
export const rowDeleteButton =
  'w-8 h-8 rounded-lg inline-flex items-center justify-center text-gray-400 dark:text-gray-500 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-kinder-orange/40'
