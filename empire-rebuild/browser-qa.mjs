// Compatibility entry point for the old standalone QA command.
process.env.QA_URL ||= 'http://127.0.0.1:5188/';
await import('./pixel-qa.mjs');
