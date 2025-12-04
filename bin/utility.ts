// bin/utility.ts

export const toPascalCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const toKebabCase = (s: string) => s.replace(/([a-z0-9]|(?=[A-Z]))([A-Z])/g, '$1-$2').toLowerCase();
export const toCamelCase = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export interface Field {
    name: string;
    tsType: string;
    mongooseType: string;
    zodType: string;
    required: boolean;
    isObjectId: boolean;
    refModel?: string;
}

export function parseFields(fieldString: string): Field[] {
    const fields = fieldString.trim().split(/\s+/).filter(f => f.length > 0);
    return fields.map(field => {
        const parts = field.split(':');
        if (parts.length < 2) {
            console.error(`Invalid field format: ${field}. Must be name:type[:prop]`);
            process.exit(1);
        }
        const [name, typeString] = parts;
        const [rawType, ...properties] = typeString.split('.');
        
        let tsType: string;
        let mongooseType: string;
        let zodType: string;
        let isObjectId = false;
        let refModel: string | undefined;

        switch (rawType.toLowerCase()) {
            case 'string':
                tsType = 'string';
                mongooseType = 'String';
                zodType = `z.string()`;
                break;
            case 'number':
                tsType = 'number';
                mongooseType = 'Number';
                zodType = `z.number()`;
                break;
            case 'boolean':
                tsType = 'boolean';
                mongooseType = 'Boolean';
                zodType = `z.boolean()`;
                break;
            case 'date':
                tsType = 'Date';
                mongooseType = 'Date';
                zodType = `z.string().datetime()`;
                break;
            case 'objectid':
                // Format: fieldName:ObjectId.required.User
                tsType = 'Types.ObjectId';
                mongooseType = 'Schema.Types.ObjectId';
                zodType = `z.string()`;
                isObjectId = true;
                // Simple heuristic for reference model (PascalCase)
                refModel = properties.find(prop => prop.charAt(0) === prop.charAt(0).toUpperCase()); 
                break;
            default:
                tsType = 'any';
                mongooseType = 'Schema.Types.Mixed';
                zodType = 'z.any()';
        }

        const isRequired = properties.includes('required') || !properties.includes('optional');
        if (!isRequired) {
            zodType += '.optional()';
        }
        
        return { name, tsType, mongooseType, zodType, required: isRequired, isObjectId, refModel };
    });
}