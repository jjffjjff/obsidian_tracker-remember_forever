import esbuild from 'esbuild';

const isProd = process.env.NODE_ENV === 'production';
const watch = process.argv.includes('--watch');

const options = {
  entryPoints: ['src/main.ts'],
  bundle: true,
  external: ['obsidian', 'electron', '@codemirror/*', '@lezer/*'],
  format: 'cjs',
  target: 'es2018',
  logLevel: 'info',
  sourcemap: isProd ? false : 'inline',
  treeShaking: true,
  outfile: 'main.js',
  minify: isProd,
  jsx: 'automatic',
  jsxImportSource: 'preact/compat',
  // preact/compat is React's API in ~12KB instead of ~135KB. Source keeps
  // importing from 'react'; these aliases and the matching tsconfig paths are
  // the only places the swap is visible. Mirror any change in both.
  alias: {
    react: 'preact/compat',
    'react-dom': 'preact/compat',
    'react-dom/client': 'preact/compat/client',
  },
};

if (watch) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
} else {
  await esbuild.build(options);
}
