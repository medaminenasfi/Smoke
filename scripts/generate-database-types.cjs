const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const prettier = require('prettier');

async function main() {
  const generatedTypes = execSync(
    'npx --yes supabase@latest gen types typescript --schema public --remote=postgresql://postgres:postgres@127.0.0.1:54322/postgres',
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
    },
  );
  const outputPath = path.resolve(process.cwd(), 'src/types/database.types.ts');
  const prettierOptions = await prettier.resolveConfig(outputPath);
  const formattedTypes = await prettier.format(generatedTypes, {
    ...prettierOptions,
    filepath: outputPath,
  });

  fs.writeFileSync(outputPath, formattedTypes, 'utf8');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
