// The game is also opened from file://. No imports or Next router at runtime.
const { outputFiles } = await Deno.bundle({
  entrypoints: ["src/panels.tsx"],
  platform: "browser",
  format: "iife",
  minify: true,
  write: false,
});
if (outputFiles.length !== 1) throw Error("Expected one inline panel script");
await Deno.writeFile("out/panels.js", outputFiles[0].contents);
