/**
 * Typo tolerance for the trader's message.
 *
 * Why this file exists: every downstream router is a vocabulary check, and a
 * vocabulary check fails on a misspelled word. "Як пройти chalange?" matched no
 * domain term, so `isOffTopic` said "not a PFT question", the message never
 * reached retrieval or the model, and the trader got the canned "це поза моєю
 * компетенцією" dismissal. The assistant looked like a dumb bot because a
 * customer typed one extra letter.
 *
 * The fix is not a dictionary of every misspelling — it is a small, explicit
 * list of the product's own terms with their common spellings, plus two
 * mechanical rules that cover the rest:
 *
 *  - inflection: a Ukrainian or Russian word is matched by its stem, so
 *    "челенджу", "челенджем" and "челенджі" all resolve to "челендж";
 *  - a typo: at most one edit for a short term, two for a long one, and only
 *    when the first two letters still match — that keeps "layout" away from
 *    "payout" and "планета" away from "план".
 *
 * The corrected text is used for routing and retrieval only. The model always
 * receives the trader's original wording, because a customer should be answered
 * in their own words, not in ours.
 */

export type VocabularyTerm = {
  /** Token written into the corrected query. English for Latin-origin terms. */
  canonical: string
  /** Accepted spellings and stems, lowercase, no punctuation. */
  variants: string[]
}

/**
 * The product's own vocabulary. Terms are deliberately narrow: only words a
 * trader uses to ask about PFT. A general word that happens to look similar
 * ("планета", "ставка", "світ") must never be pulled in.
 */
const TERMS: VocabularyTerm[] = [
  {
    canonical: 'challenge',
    variants: ['challenge', 'challange', 'chalange', 'chalenge', 'challeng', 'challendge', 'челендж', 'челлендж', 'челенж', 'челіндж', 'челленж'],
  },
  {
    canonical: 'evaluation',
    variants: ['evaluation', 'evaluaton', 'евалюація', 'евалюация', 'еваллюація'],
  },
  {
    canonical: 'drawdown',
    variants: ['drawdown', 'drawdawn', 'drawdon', 'drowdown', 'drowdawn', 'дровдаун', 'дроудаун', 'дравдаун', 'дровдавн', 'дроудавн', 'дровадаун'],
  },
  {
    canonical: 'payout',
    // "віплата" is the most common Ukrainian misspelling of "виплата": the
    // prefix rule needs the stem spelled the way the trader typed it.
    variants: ['payout', 'payouts', 'payot', 'пейаут', 'пейоут', 'пейот', 'пайаут', 'пейаути', 'виплат', 'віплат', 'выплат', 'виплач'],
  },
  {
    canonical: 'withdraw',
    variants: ['withdraw', 'withdrawal', 'withdrow', 'виведен', 'выведен', 'вивод', 'вывод', 'віздро'],
  },
  {
    canonical: 'funded',
    variants: ['funded', 'fundet', 'фандед', 'фундед', 'фундет', 'фандет'],
  },
  {
    canonical: 'kyc',
    variants: ['kyc', 'кис', 'кюс', 'кйс'],
  },
  {
    canonical: 'reset',
    variants: ['reset', 'ресет', 'резет', 'риссет', 'ресетт', 'резетт'],
  },
  {
    canonical: 'frozen',
    variants: ['frozen', 'freeze', 'фрозен', 'фрізен', 'фрозн', 'фріз', 'фрізз'],
  },
  {
    canonical: 'breach',
    variants: ['breach', 'breech', 'breache', 'бріч', 'бреч', 'бріач'],
  },
  {
    canonical: 'consistency',
    variants: ['consistency', 'consistancy', 'консистенсі', 'консістенсі', 'консистенси', 'консістенси'],
  },
  {
    canonical: 'leverage',
    variants: ['leverage', 'leverge', 'левередж', 'леверідж', 'леверидж', 'левераж'],
  },
  {
    canonical: 'spread',
    variants: ['spread', 'spreads', 'спред', 'спрід', 'спредд', 'спреад'],
  },
  {
    canonical: 'swap',
    variants: ['swap', 'swaps', 'своп', 'свап', 'свопи', 'свопп'],
  },
  {
    canonical: 'hedging',
    variants: ['hedging', 'hedge', 'hedgin', 'hedjing', 'хеджування', 'хеджуват', 'хеджинг', 'хеджінг'],
  },
  {
    canonical: 'slippage',
    variants: ['slippage', 'slipage', 'сліппедж', 'сліпедж', 'сліпейдж', 'сліпадж'],
  },
  {
    canonical: 'target',
    variants: ['target', 'targed', 'таргет', 'таргетт'],
  },
  {
    canonical: 'inactivity',
    variants: ['inactivity', 'inactiviti', 'інактивність', 'инактивность', 'інактівність'],
  },
  {
    canonical: 'addon',
    variants: ['addon', 'аддон', 'адон', 'аддонн'],
  },
  {
    canonical: 'refund',
    variants: ['refund', 'refound', 'рефанд', 'рефунд', 'рефант'],
  },
  {
    canonical: 'blackout',
    variants: ['blackout', 'blackaut', 'блекаут', 'блек-аут'],
  },
  {
    canonical: 'allocation',
    variants: ['allocation', 'alocation', 'allocaton', 'алокація', 'аллокація'],
  },
  {
    canonical: 'aggregate',
    variants: ['aggregate', 'agregate', 'агрегат', 'агрегейт'],
  },
  {
    canonical: 'martingale',
    variants: ['martingale', 'martingail', 'мартингейл', 'мартінгейл', 'мартінґейл', 'мартинґейл'],
  },
  {
    canonical: 'vpn',
    variants: ['vpn', 'впн'],
  },
  {
    canonical: 'vps',
    variants: ['vps', 'впс'],
  },
  {
    canonical: 'discount',
    variants: ['discount', 'discaunt', 'дисконт', 'діскаунт', 'дискаунт', 'дісконт'],
  },
  {
    canonical: 'promo',
    variants: ['promo', 'promocode', 'промо', 'промокод'],
  },
  {
    canonical: 'waitlist',
    variants: ['waitlist', 'wait-list', 'вейтлист', 'вайтлист', 'вейтліст'],
  },
  {
    canonical: 'checkout',
    variants: ['checkout', 'check-out', 'чекаут', 'чек-аут'],
  },
  {
    canonical: 'manifest',
    variants: ['manifest', 'маніфест', 'манифест'],
  },
  {
    canonical: 'equity',
    variants: ['equity', 'equiti', 'еквіті', 'эквити', 'екуіті'],
  },
  {
    canonical: 'balance',
    variants: ['balance', 'balanse', 'баланс', 'балансі'],
  },
  {
    canonical: 'backup',
    variants: ['backup', 'back-up', 'бекап', 'бэкап', 'бекуп'],
  },
  {
    canonical: 'trailing',
    variants: ['trailing', 'trailling', 'трейлінг', 'трейлинг', 'трейлін'],
  },
  {
    canonical: 'news',
    variants: ['news', 'новин', 'новости', 'новость'],
  },
  {
    canonical: 'phase',
    variants: ['phase', 'фейз'],
  },
  {
    canonical: 'profit',
    variants: ['profit', 'profitable', 'профіт', 'профит', 'профітабл'],
  },
  {
    canonical: 'trading',
    variants: ['trading', 'tradin', 'трейдинг', 'трейдінг'],
  },
  {
    canonical: 'scalping',
    variants: ['scalping', 'скальпінг', 'скальпинг', 'скальпін'],
  },
  {
    canonical: 'copytrading',
    variants: ['copytrading', 'copy-trading', 'copier', 'копітрейдинг', 'копитрейдинг', 'копітрейдінг'],
  },
]

const EXACT = new Map<string, string>()
for (const term of TERMS) {
  for (const variant of term.variants) {
    if (!EXACT.has(variant)) EXACT.set(variant, term.canonical)
  }
}

/** A stem this long is safe to match as a prefix: short stems match real words. */
const MIN_STEM = 5
/** Stems may be followed by a long inflection ("челендж" + "ами"). */
const MAX_INFLECTION = 6
/** Shorter terms only tolerate a single edit; long ones two. */
const FUZZY_LONG_TERM = 8

/** Optimal-string-alignment distance, abandoned once it exceeds `limit`. */
function editDistance(left: string, right: string, limit: number): number {
  if (Math.abs(left.length - right.length) > limit) return limit + 1
  const previous = new Array<number>(right.length + 1)
  const current = new Array<number>(right.length + 1)
  const beforePrevious = new Array<number>(right.length + 1)
  for (let column = 0; column <= right.length; column += 1) previous[column] = column
  for (let row = 1; row <= left.length; row += 1) {
    current[0] = row
    let rowMinimum = current[0]!
    for (let column = 1; column <= right.length; column += 1) {
      const cost = left[row - 1] === right[column - 1] ? 0 : 1
      let value = Math.min(previous[column]! + 1, current[column - 1]! + 1, previous[column - 1]! + cost)
      // A transposition ("chalange" -> "challange") counts as one edit.
      if (row > 1 && column > 1 && left[row - 1] === right[column - 2] && left[row - 2] === right[column - 1]) {
        value = Math.min(value, beforePrevious[column - 2]! + 1)
      }
      current[column] = value
      if (value < rowMinimum) rowMinimum = value
    }
    if (rowMinimum > limit) return limit + 1
    for (let column = 0; column <= right.length; column += 1) {
      beforePrevious[column] = previous[column]!
      previous[column] = current[column]!
    }
  }
  return previous[right.length]!
}

/**
 * Canonical form of one token, or null when the token is not a product term in
 * any recognizable spelling. A correctly spelled token returns itself.
 */
export function correctToken(token: string): string | null {
  if (token.length < 3) return null

  const exact = EXACT.get(token)
  if (exact) return exact

  // Inflection: "челенджу" and "челенджем" are the same word as "челендж".
  if (token.length > MIN_STEM) {
    for (const term of TERMS) {
      for (const variant of term.variants) {
        if (variant.length < MIN_STEM) continue
        if (token.length > variant.length + MAX_INFLECTION) continue
        if (token.startsWith(variant)) return term.canonical
      }
    }
  }

  // A typo. The first two letters must still match, which is what keeps a real
  // word away from a term it merely resembles.
  let best: { canonical: string; distance: number; length: number } | null = null
  for (const term of TERMS) {
    for (const variant of term.variants) {
      if (variant.length < MIN_STEM) continue
      if (Math.abs(variant.length - token.length) > 2) continue
      if (variant.slice(0, 2) !== token.slice(0, 2)) continue
      const limit = variant.length >= FUZZY_LONG_TERM ? 2 : 1
      const distance = editDistance(token, variant, limit)
      if (distance > limit) continue
      if (!best || distance < best.distance || (distance === best.distance && variant.length > best.length)) {
        best = { canonical: term.canonical, distance, length: variant.length }
      }
    }
  }
  return best ? best.canonical : null
}

/**
 * The message with product terms spelled canonically, lowercase, punctuation
 * dropped. Used for routing, retrieval and the FAQ index — never for the model
 * prompt, which keeps the trader's own words.
 */
export function normalizeTraderQuery(text: string): string {
  return String(text)
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((token) => token.length > 0)
    .map((token) => correctToken(token) ?? token)
    .join(' ')
}

/** Every canonical term, for tests and diagnostics. */
export function canonicalTerms(): string[] {
  return TERMS.map((term) => term.canonical)
}
