import { runCli } from "./cli.js";

const exitCode = await runCli(process.argv.slice(2), {
  stdout: (text) => console.log(text),
  stderr: (text) => console.error(text),
  env: process.env,
});

process.exitCode = exitCode;
