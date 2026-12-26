/** One message of the chat. `me` = the student's own earlier reply. */
export interface ChatMessage { name: string; text: string; me?: boolean }

/**
 * Complete the Chat: a short messenger chat; the student gives the next
 * reply — picks it from `options` (one right, `correctIndex`) or writes it
 * (`answer`, other accepted replies after "/").
 */
export interface CompleteChatItem {
  chat: ChatMessage[]
  options?: string[]
  correctIndex?: number
  answer?: string
}

export type CompleteChatConfig = Record<string, never>
export type CompleteChatState = Record<string, never>
