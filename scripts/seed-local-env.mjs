/**
 * Environment preload for `node scripts/local-db.cjs seed`.
 *
 * Loads the real integration keys from .env.local, then lets the local file
 * win — it holds the generated demo trader password. The database URL and the
 * seed guards are set by the caller, not here, so there is one source of truth
 * for which database is being seeded.
 */
import { config } from 'dotenv'

config({ path: '.env.local' })
config({ path: '.env.development.local', override: true })
