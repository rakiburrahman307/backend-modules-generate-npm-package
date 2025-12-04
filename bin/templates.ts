import { Field, toPascalCase, toKebabCase } from './utility';

// --- TEMPLATE 1: INTERFACE ---
export const interfaceTemplate = (moduleName: string, fields: Field[]) => {
    const pascalName = toPascalCase(moduleName);
    const tsFields = fields.map(f => `\t${f.name}: ${f.tsType}${f.tsType === 'Types.ObjectId' ? (f.refModel ? ` | I${f.refModel}` : '') : ''};`).join('\n');
    const needsTypes = fields.some(f => f.tsType.includes('Types.ObjectId'));
    const imports = needsTypes ? `import { Model, Types } from 'mongoose';` : `import { Model } from 'mongoose';`;

    return `${imports}
${fields.filter(f => f.refModel).map(f => `import { I${f.refModel} } from '../${toKebabCase(f.refModel!)}/${toKebabCase(f.refModel!)}.interface';`).join('\n')}

export type I${pascalName} = {
${tsFields}
};

export interface ${pascalName}Model extends Model<I${pascalName}> {}
`;
};

// --- TEMPLATE 2: MODEL ---
export const modelTemplate = (moduleName: string, fields: Field[]) => {
    const pascalName = toPascalCase(moduleName);
    const imports = fields.some(f => f.tsType.includes('Types.ObjectId')) ? `import { model, Schema, Types } from 'mongoose';` : `import { model, Schema } from 'mongoose';`;
    const schemaFields = fields.map(f => {
        let fieldString = `\t\t${f.name}: {\n\t\t\ttype: ${f.mongooseType},`;
        if (f.required) {
            fieldString += `\n\t\t\trequired: true,`;
        }
        if (f.isObjectId && f.refModel) {
            fieldString += `\n\t\t\tref: '${f.refModel}',`;
        }
        fieldString += `\n\t\t},`;
        return fieldString;
    }).join('\n');

    return `${imports}
import { I${pascalName}, ${pascalName}Model } from './${moduleName}.interface';

const ${moduleName}Schema = new Schema<I${pascalName}, ${pascalName}Model>(
\t{
${schemaFields}
\t},
\t{ 
\t\ttimestamps: true,
\t\ttoJSON: { 
\t\t\tvirtuals: true,
\t\t\ttransform: (doc, ret) => {
\t\t\t\tdelete ret.__v; // Clean up version key
\t\t\t}
\t\t},
\t},
);

export const ${pascalName} = model<I${pascalName}, ${pascalName}Model>('${pascalName}', ${moduleName}Schema);
`;
};

// --- TEMPLATE 3: SERVICE (Updated for QueryBuilder) ---
export const serviceTemplate = (moduleName: string) => {
    const pascalName = toPascalCase(moduleName);
    const interfaceName = `I${pascalName}`;
    const searchableFields = ['name', 'email']; // Customize as needed based on your interface

    return `import { StatusCodes } from 'http-status-codes';
import AppError from '../../../errors/AppError';
import { ${pascalName} } from './${moduleName}.model';
import { ${interfaceName} } from './${moduleName}.interface';
import { IGenericResponse } from '../../../interfaces/common';
import QueryBuilder from '../../builder/QueryBuilder';

const searchableFields = ['${searchableFields.join("', '")}']; 

// 1. Create ${moduleName}
const create${pascalName}ToDB = async (payload: ${interfaceName}): Promise<${interfaceName}> => {
    const createDoc = await ${pascalName}.create(payload);
    if (!createDoc) {
        throw new AppError(StatusCodes.BAD_REQUEST, 'Failed to create ${moduleName}');
    }
    return createDoc;
};

// 2. Get All ${moduleName}s (Using QueryBuilder)
const getAll${pascalName}sFromDB = async (
    query: Record<string, unknown>,
): Promise<IGenericResponse<${interfaceName}[]>> => {
    const ${moduleName}Query = new QueryBuilder(
        ${pascalName}.find(),
        query,
    )
    .search(searchableFields)
    .filter()
    .sort()
    .paginate()
    .fields();

    const result = await ${moduleName}Query.modelQuery.exec();
    const meta = await ${moduleName}Query.countTotal();

    return {
        meta,
        data: result,
    };
};

// 3. Get Single ${moduleName}
const getSingle${pascalName}FromDB = async (id: string): Promise<${interfaceName} | null> => {
    const result = await ${pascalName}.findById(id);
    if (!result) {
        throw new AppError(StatusCodes.NOT_FOUND, '${pascalName} not found!');
    }
    return result;
};

// 4. Update ${moduleName}
const update${pascalName}ToDB = async (id: string, payload: Partial<${interfaceName}>): Promise<${interfaceName} | null> => {
    const updateDoc = await ${pascalName}.findOneAndUpdate({ _id: id }, payload, {
        new: true,
    });
    if (!updateDoc) {
        throw new AppError(StatusCodes.NOT_FOUND, '${pascalName} not found!');
    }
    return updateDoc;
};

// 5. Delete ${moduleName}
const delete${pascalName}ToDB = async (id: string): Promise<any> => {
    const deleteDoc = await ${pascalName}.findByIdAndDelete(id);
    if (!deleteDoc) {
        throw new AppError(StatusCodes.NOT_FOUND, '${pascalName} not found!');
    }
    return deleteDoc;
};

export const ${pascalName}Service = {
    create${pascalName}ToDB,
    getAll${pascalName}sFromDB,
    getSingle${pascalName}FromDB,
    update${pascalName}ToDB,
    delete${pascalName}ToDB,
};
`;
};


// --- TEMPLATE 4: CONTROLLER (Updated for QueryBuilder) ---
export const controllerTemplate = (moduleName: string) => {
    const pascalName = toPascalCase(moduleName);

    return `
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { StatusCodes } from "http-status-codes";
import { ${pascalName}Service } from './${moduleName}.service';

// 1. Create ${pascalName}
const create${pascalName} = catchAsync(async (req, res) => {
    const payload = req.body;
    const result = await ${pascalName}Service.create${pascalName}ToDB(payload);

    sendResponse(res, {
        statusCode: StatusCodes.CREATED,
        success: true,
        message: '${pascalName} Created Successfully',
        data: result,
    });
});

// 2. Get All ${pascalName}s
const getAll${pascalName}s = catchAsync(async (req, res) => {
    // We pass the entire query object to the service for QueryBuilder to handle
    const result = await ${pascalName}Service.getAll${pascalName}sFromDB(req.query);

    sendResponse(res, {
        statusCode: StatusCodes.OK,
        success: true,
        message: '${pascalName}s retrieved Successfully',
        meta: result.meta,
        data: result.data,
    });
});

// 3. Get Single ${pascalName}
const getSingle${pascalName} = catchAsync(async (req, res) => {
    const id = req.params.id;
    const result = await ${pascalName}Service.getSingle${pascalName}FromDB(id);

    sendResponse(res, {
        statusCode: StatusCodes.OK,
        success: true,
        message: '${pascalName} retrieved Successfully',
        data: result,
    });
});

// 4. Update ${pascalName}
const update${pascalName} = catchAsync(async (req, res) => {
    const id = req.params.id;
    const payload = req.body;
    const result = await ${pascalName}Service.update${pascalName}ToDB(id, payload);

    sendResponse(res, {
        statusCode: StatusCodes.OK,
        success: true,
        message: '${pascalName} Updated Successfully',
        data: result,
    });
});

// 5. Delete ${pascalName}
const delete${pascalName} = catchAsync(async (req, res) => {
    const id = req.params.id;
    const result = await ${pascalName}Service.delete${pascalName}ToDB(id);

    sendResponse(res, {
        statusCode: StatusCodes.OK,
        success: true,
        message: '${pascalName} Deleted Successfully',
        data: result,
    });
});

export const ${pascalName}Controller = {
    create${pascalName},
    getAll${pascalName}s,
    getSingle${pascalName},
    update${pascalName},
    delete${pascalName},
};
`;
};

// --- TEMPLATE 5: VALIDATION (ZOD) ---
export const validationTemplate = (moduleName: string, fields: Field[]) => {
    const pascalName = toPascalCase(moduleName);
    const createFields = fields.map(f => `\t\t${f.name}: ${f.zodType},`).join('\n');
    const updateFields = fields.map(f => `\t\t${f.name}: ${f.zodType.endsWith('.optional()') ? f.zodType : `${f.zodType}.optional()`},`).join('\n');

    return `import { z } from 'zod';

const create${pascalName}ZodSchema = z.object({
\tbody: z.object({
${createFields}
\t}),
});

const update${pascalName}ZodSchema = z.object({
\tbody: z.object({
${updateFields}
\t}).partial(),
});

export const ${pascalName}Validation = {
\tcreate${pascalName}ZodSchema,
\tupdate${pascalName}ZodSchema,
};
`;
};

// --- TEMPLATE 6: ROUTES ---
export const routesTemplate = (moduleName: string) => {
    const pascalName = toPascalCase(moduleName);

    return `import express from 'express';
import { USER_ROLES } from '../../../enums/user';
import { ${pascalName}Controller } from './${moduleName}.controller';
import { ${pascalName}Validation } from './${moduleName}.validation';
import validateRequest from '../../middleware/validateRequest';
import auth from '../../middleware/auth';

const router = express.Router();

router.post("/create", auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.USER), validateRequest(${pascalName}Validation.create${pascalName}ZodSchema),${pascalName}Controller.create${pascalName})
router.get("/", auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.USER), ${pascalName}Controller.getAll${pascalName}s);
router.get("/:id", auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.USER), ${pascalName}Controller.getSingle${pascalName});
router.delete("/delete/:id", auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN), ${pascalName}Controller.delete${pascalName})
router.patch("/update/:id",validateRequest(${pascalName}Validation.update${pascalName}ZodSchema),auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.USER),${pascalName}Controller.update${pascalName});

export const ${pascalName}Routes = router;
`;
};
