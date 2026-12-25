// The five research topics. Their colours live in TOPIC_COLORS (src/constants) and TopicTag.
// Import-free: the episode and summary catalogues load it under plain Node too.
export const TOPICS = ['ai', 'se', 'cloud', 'rai', 'sec'] as const
export type Topic = typeof TOPICS[number]
