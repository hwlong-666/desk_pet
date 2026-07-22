const { copyFileSync, mkdirSync } = require('node:fs');
const { join } = require('node:path');

const sourceDirectory = join(__dirname, '..', 'renderer');
const outputDirectory = join(__dirname, '..', 'dist', 'renderer');

mkdirSync(outputDirectory, { recursive: true });
copyFileSync(join(sourceDirectory, 'index.html'), join(outputDirectory, 'index.html'));
copyFileSync(join(sourceDirectory, 'styles.css'), join(outputDirectory, 'styles.css'));
