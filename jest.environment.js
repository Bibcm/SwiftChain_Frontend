const { TestEnvironment: JSDOMEnvironment } = require('jest-environment-jsdom');

/**
 * jsdom does not implement the fetch API or the request/response primitives,
 * which the app (and Next.js) rely on. Expose Node's implementations so tests
 * run against the same globals they would in the browser/Next runtime.
 */
class CustomJSDOMEnvironment extends JSDOMEnvironment {
  constructor(config, context) {
    super(config, context);

    const globals = {
      fetch,
      Request,
      Response,
      Headers,
      FormData,
      AbortController,
      AbortSignal,
      TextEncoder,
      TextDecoder,
      structuredClone,
      ReadableStream,
      WritableStream,
      TransformStream,
      Blob,
      File,
    };

    for (const [name, value] of Object.entries(globals)) {
      if (typeof value !== 'undefined' && this.global[name] === undefined) {
        this.global[name] = value;
      }
    }
  }
}

module.exports = CustomJSDOMEnvironment;
