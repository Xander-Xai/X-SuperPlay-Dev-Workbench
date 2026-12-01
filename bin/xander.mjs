#!/usr/bin/env node

import { main } from "../tools/xander.mjs";

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  console.error("ERROR: " + error.message);
  process.exitCode = 2;
}
