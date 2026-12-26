// Cheerio still imports node predicates through domutils 3. Keep the patched
// traversal implementation and re-export the predicates from their owner.
export * from 'domutils-core'
export {isTag,isCDATA,isText,isComment,isDocument} from 'domhandler'
