/** The logger the server runs with, which prints each log entry to stdout as one JSON object per line. */

import * as Logger from "effect/Logger";

/** Effect's JSON logger in place of the default one. */
export const JsonLogger = Logger.layer([Logger.consoleJson]);
