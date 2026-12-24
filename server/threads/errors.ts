export type ThreadErrorCode
  = | 'forbidden'
    | 'room_not_found'
    | 'thread_not_found'
    | 'thread_deleted'
    | 'comment_not_found'
    | 'comment_deleted'
    | 'comment_too_long'
    | 'reply_target_not_found'
    | 'emoji_not_allowed'
    | 'thread_too_long'
    | 'event_not_found'

export class ThreadError extends Error {
  readonly code: ThreadErrorCode

  constructor(code: ThreadErrorCode, message?: string) {
    super(message ?? code)
    this.name = 'ThreadError'
    this.code = code
  }
}
