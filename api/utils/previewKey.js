const crypto = require('crypto')

/**
 * The key that opens a future day's round 2 for a private preview. Only
 * its SHA-256 is kept here; the key itself is never committed. Set
 * ROUND2_PREVIEW_KEY_HASH to use another key.
 */
const PREVIEW_KEY_HASH =
  process.env.ROUND2_PREVIEW_KEY_HASH ||
  'fb74014fc2632c59a2df5af902030fabbb75402130500562b3a9abf3d736f87d'

const sha256 = (text) => crypto.createHash('sha256').update(text).digest()

/** True when key is the preview key. */
const isPreviewKey = (key, hash = PREVIEW_KEY_HASH) => {
  if (typeof key !== 'string' || key.length === 0 || key.length > 200) {
    return false
  }
  const expected = Buffer.from(hash, 'hex')
  const given = sha256(key)
  return (
    expected.length === given.length && crypto.timingSafeEqual(expected, given)
  )
}

module.exports = { isPreviewKey, sha256 }
