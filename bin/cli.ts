import * as fs from 'fs';
import * as path from 'path';
import { parseFields, toPascalCase, toKebabCase } from './utility';
import {
    interfaceTemplate,
    modelTemplate,
    serviceTemplate,
    controllerTemplate,
    validationTemplate,
    routesTemplate,
} from './templates';

// --- CONFIGURATION ---
const BASE_MODULE_PATH = './src/app/modules';
// WARNING: Ensure this path is correct relative to where you run your build command (e.g., from the project root)!
const MAIN_ROUTES_INDEX_FILE = './src/routes/index.ts';
// --- END CONFIGURATION ---

/**
 * Updates the main routes/index.ts file to include the new module's route.
 */
function updateMainRoutesFile(moduleName: string) {
    const pascalName = toPascalCase(moduleName);
    const routeVariableName = `${pascalName}Routes`;

    // Using plural route path for RESTful API standard (e.g., /special-events)
    const routePath = `/${toKebabCase(moduleName)}s`;
    const routesFilePath = MAIN_ROUTES_INDEX_FILE;

    if (!fs.existsSync(routesFilePath)) {
        console.error(`❌ Error: Main routes file not found at ${routesFilePath}. Skipping route integration.`);
        return;
    }

    try {
        let content = fs.readFileSync(routesFilePath, 'utf8');

        // 1. Add Import Statement
        const newImport = `import { ${routeVariableName} } from '../app/modules/${moduleName}/${moduleName}.route';`;

        // Find all existing import lines
        const importPattern = /^(import\s+.*from\s+.*['"].*;)$/gm;
        const matches = Array.from(content.matchAll(importPattern)); // Use Array.from for safety

        if (matches.length > 0) {
            // Find the index right after the last import statement
            const lastMatch = matches[matches.length - 1];
            const insertionIndex = lastMatch.index! + lastMatch[0].length;

            // Insert the new import on a new line after the last existing import
            content = content.slice(0, insertionIndex) +
                `\n${newImport}` +
                content.slice(insertionIndex);
        } else {
            // Fallback if no imports are found (should not happen in a real project)
            content = `${newImport}\n${content}`;
        }

        // 2. Add Route to the 'routes' Array
        const newRouteEntry = `\t{\n\t\tpath: '${routePath}',\n\t\troute: ${routeVariableName},\n\t},`;

        // Find the closing '];' of the routes array. Removed 's' flag which requires ES2018+.
        const routesArrayEndPattern = /(\n\s*\];)/;
        const routesArrayEndMatch = content.match(routesArrayEndPattern);

        if (routesArrayEndMatch && routesArrayEndMatch.index !== undefined) {
            const insertionIndex = routesArrayEndMatch.index;

            // Insert the new route entry just before the closing '];'
            content = content.slice(0, insertionIndex) +
                `,\n${newRouteEntry}` + // Add comma and new entry
                content.slice(insertionIndex);
        } else {
            console.error('⚠️ Warning: Could not reliably find the end of "const routes = [...]" array. Manual route addition needed.');
        }

        fs.writeFileSync(routesFilePath, content, 'utf8');
        console.log(`✅ Main routes file updated: ${routeVariableName} added at ${routePath}.`);
    } catch (error) {
        // Logging specific error if file operations fail
        console.error(`❌ Error updating routes file: ${error instanceof Error ? error.message : String(error)}`);
    }
}


function generateModule(moduleName: string, fieldString: string) {
    if (!moduleName || !fieldString) {
        console.error('Usage: modgen <moduleName> <field1:type:props field2:type:props ...>');
        process.exit(1);
    }

    const fields = parseFields(fieldString);
    const moduleDir = path.join(BASE_MODULE_PATH, moduleName);

    if (fs.existsSync(moduleDir)) {
        console.error(`❌ Error: Directory '${moduleDir}' already exists. Aborting.`);
        process.exit(1);
    }

    fs.mkdirSync(moduleDir, { recursive: true });
    console.log(`✅ Directory '${moduleDir}' created.`);

    const files = [
        { name: `${moduleName}.interface.ts`, content: interfaceTemplate(moduleName, fields) },
        { name: `${moduleName}.model.ts`, content: modelTemplate(moduleName, fields) },
        { name: `${moduleName}.service.ts`, content: serviceTemplate(moduleName) },
        { name: `${moduleName}.controller.ts`, content: controllerTemplate(moduleName) },
        { name: `${moduleName}.validation.ts`, content: validationTemplate(moduleName, fields) },
        { name: `${moduleName}.route.ts`, content: routesTemplate(moduleName) }, // Ensures consistent file naming
    ];

    files.forEach(file => {
        const filePath = path.join(moduleDir, file.name);
        fs.writeFileSync(filePath, file.content, 'utf8');
        console.log(`   - ${file.name} created.`);
    });

    // --- Step 2: Update Main Routes File ---
    updateMainRoutesFile(moduleName);

    console.log(`\n🎉 ${toPascalCase(moduleName)} module generation complete!`);
}

// CLI Entry Point
const args = process.argv.slice(2);
const moduleName = args[0];
const fieldString = args.slice(1).join(' ');

generateModule(moduleName, fieldString);