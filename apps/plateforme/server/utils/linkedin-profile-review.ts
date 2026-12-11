import { Buffer } from 'node:buffer'
import type { UserRole } from '../../../../layers/mongulu/app/types/profile'
import type { LinkedInDetails, LinkedInReviewEdits } from '../../shared/types/linkedin-review'
import { isLinkedInReviewExperience, normalizeLinkedInReviewText } from '../../shared/utils/linkedin-review'

export interface LinkedInReviewData {
  attempt: string
  input: { linkedinUrl: string, role: UserRole }
  details: LinkedInDetails
  skills: string[]
  raw: unknown[]
}

type LinkedInReviewReceipt = LinkedInReviewData & { expiresAt: number }

const receiptPrefix = 'v1.'
const reviewDurationMs = 30 * 60 * 1000
const maxPayloadBytes = 1024 * 1024
const nonceBytes = 12
const tagBytes = 16
const maxReceiptLength = receiptPrefix.length + Math.ceil((maxPayloadBytes + nonceBytes + tagBytes) * 4 / 3)
const encoder = new TextEncoder()

// HKDF sépare la clé de chiffrement de la clé utilisée par le client Supabase.
async function reviewKey(secret: string) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), 'HKDF', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: encoder.encode('manzi:linkedin-profile-review:v1') },
    key,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

function reviewCipher(profileId: string, iv: Uint8Array<ArrayBuffer>): AesGcmParams {
  return { name: 'AES-GCM', iv, additionalData: encoder.encode(profileId) }
}

export async function createLinkedInReviewReceipt(review: LinkedInReviewData, secret: string, profileId: string) {
  const payload: LinkedInReviewReceipt = { ...review, expiresAt: Date.now() + reviewDurationMs }
  const plaintext = encoder.encode(JSON.stringify(payload))
  if (plaintext.length > maxPayloadBytes) return null
  const iv = crypto.getRandomValues(new Uint8Array(nonceBytes))
  const ciphertext = await crypto.subtle.encrypt(reviewCipher(profileId, iv), await reviewKey(secret), plaintext)
  return receiptPrefix + Buffer.concat([iv, new Uint8Array(ciphertext)]).toString('base64url')
}

export async function openLinkedInReviewReceipt(receipt: unknown, secret: string, profileId: string) {
  if (typeof receipt !== 'string' || receipt.length > maxReceiptLength || !receipt.startsWith(receiptPrefix)) return null
  const encoded = receipt.slice(receiptPrefix.length)
  const bytes = Buffer.from(encoded, 'base64url')
  if (bytes.length <= nonceBytes + tagBytes || bytes.toString('base64url') !== encoded) return null

  const key = await reviewKey(secret)
  const iv = bytes.subarray(0, nonceBytes)
  const plaintext = await crypto.subtle.decrypt(reviewCipher(profileId, iv), key, bytes.subarray(nonceBytes)).catch(() => null)
  return plaintext === null ? null : JSON.parse(new TextDecoder().decode(plaintext)) as LinkedInReviewReceipt
}

export function validateLinkedInReviewEdits(value: unknown, importedSkills: string[]): LinkedInReviewEdits | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const edits = value as Partial<LinkedInReviewEdits>
  const headline = normalizeLinkedInReviewText(edits.headline)
  const companyOrSchool = normalizeLinkedInReviewText(edits.companyOrSchool)
  if (headline === null || companyOrSchool === null || !isLinkedInReviewExperience(edits.yearsOfExperience)) return null
  if (!Array.isArray(edits.skills) || edits.skills.length > importedSkills.length) return null

  const allowed = new Set(importedSkills)
  if (edits.skills.some(skill => !allowed.has(skill))) return null
  return { headline, companyOrSchool, yearsOfExperience: edits.yearsOfExperience, skills: [...new Set(edits.skills)] }
}
