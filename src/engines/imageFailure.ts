import type { ImageFailure } from '../types/image'

export class ImageProcessingError extends Error {
  readonly kind: ImageFailure['kind']
  readonly code: ImageFailure['code']

  constructor(kind: ImageFailure['kind'], message: string, code?: ImageFailure['code']) {
    super(message)
    this.kind = kind
    this.code = code
  }
}

export function asImageFailure(error: unknown): ImageFailure {
  return {
    kind: error instanceof ImageProcessingError ? error.kind : 'temporary',
    code: error instanceof ImageProcessingError ? error.code : undefined,
    message: error instanceof Error ? error.message : '이미지를 변환할 수 없습니다.',
  }
}

export function imageDecodeFailure(error: unknown): ImageProcessingError {
  if (error instanceof RangeError ||
    error instanceof DOMException && ['AbortError', 'OperationError', 'QuotaExceededError'].includes(error.name)) {
    return new ImageProcessingError('temporary', '이미지 읽기가 중단됐습니다. 잠시 후 다시 시도해 주세요.')
  }
  return new ImageProcessingError('file', '이미지 데이터를 읽을 수 없습니다. 원본 파일을 확인해 주세요.')
}
