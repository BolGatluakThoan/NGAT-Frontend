import { createWorker } from 'tesseract.js'

export type ReceiptOcrResult = {
  text: string
  confidence: number
  referenceFound: boolean
  amountFound: boolean
  detectedAmount: string | null
}

export type ReceiptOcrProgress = {
  status: string
  progress: number
}

function normalizeReference(value: string) {
  return value.normalize('NFKD').toUpperCase().replace(/[^A-Z0-9]/g, '')
}

function amountInMinorUnits(value: string): number | null {
  const compact = value.replace(/\s/g, '')
  const lastDot = compact.lastIndexOf('.')
  const lastComma = compact.lastIndexOf(',')
  const decimalIndex = Math.max(lastDot, lastComma)
  let normalized = compact

  if (decimalIndex >= 0 && compact.length - decimalIndex - 1 <= 2) {
    normalized = `${compact.slice(0, decimalIndex).replace(/[.,]/g, '')}.${compact.slice(decimalIndex + 1)}`
  } else {
    normalized = compact.replace(/[.,]/g, '')
  }

  const amount = Number(normalized)
  return Number.isFinite(amount) ? Math.round(amount * 100) : null
}

function containsExpectedAmount(text: string, expectedAmount: string) {
  const expected = amountInMinorUnits(expectedAmount)
  if (expected === null) return false
  const candidates = text.match(/\d+(?:[., ]\d{1,3})*/g) ?? []
  return candidates.some((candidate) => amountInMinorUnits(candidate) === expected)
}

function findDetectedAmount(text: string, expectedAmount: string) {
  const expected = amountInMinorUnits(expectedAmount)
  if (expected === null) return null

  const matches = [
    ...text.matchAll(/(?:amount|total|paid|payment|credit|debit|etb|birr|ብር)\s*[:\-]?\s*([0-9][0-9,]*(?:[.,][0-9]{1,2})?)/gi),
    ...text.matchAll(/([0-9][0-9,]*(?:[.,][0-9]{1,2})?)\s*(?:etb|birr|ብር)/gi),
  ]
  const candidates = matches
    .map((match) => match[1])
    .filter((candidate): candidate is string => Boolean(candidate))
    .map((candidate) => amountInMinorUnits(candidate))
    .filter((candidate): candidate is number => candidate !== null && candidate > 0)
    .sort((left, right) => Math.abs(expected - left) - Math.abs(expected - right))

  return candidates[0] === undefined ? null : (candidates[0] / 100).toFixed(2)
}

export async function readPaymentReceipt(
  image: Blob,
  transactionReference: string,
  amount: string,
  onProgress: (progress: ReceiptOcrProgress) => void,
): Promise<ReceiptOcrResult> {
  const worker = await createWorker('eng+amh', 1, {
    logger: ({ status, progress }) => onProgress({ status, progress }),
  })

  try {
    const result = await worker.recognize(image)
    const text = result.data.text.trim()
    const normalizedText = normalizeReference(text)
    const normalizedReference = normalizeReference(transactionReference)

    return {
      text,
      confidence: result.data.confidence,
      referenceFound: normalizedReference.length > 0 && normalizedText.includes(normalizedReference),
      amountFound: containsExpectedAmount(text, amount),
      detectedAmount: findDetectedAmount(text, amount),
    }
  } finally {
    await worker.terminate()
  }
}
