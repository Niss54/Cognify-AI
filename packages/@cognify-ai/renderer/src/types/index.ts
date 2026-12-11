// The slide object model is the canonical contract from @cognify-ai/dsl. The renderer
// no longer vendors its own copy; it re-exports the DSL types here so the public
// `@cognify-ai/renderer/types` surface stays intact.
export * from '@cognify-ai/dsl';
export * from './effects';
