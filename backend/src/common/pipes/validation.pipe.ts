import {
  BadRequestException,
  ValidationError,
  ValidationPipe,
} from '@nestjs/common';

function formatValidationErrors(
  validationErrors: ValidationError[],
  parentPath = '',
): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const err of validationErrors) {
    const field = parentPath ? `${parentPath}.${err.property}` : err.property;
    if (err.constraints) {
      result[field] = Object.values(err.constraints);
    }
    if (err.children && err.children.length > 0) {
      Object.assign(result, formatValidationErrors(err.children, field));
    }
  }
  return result;
}

export function createValidationPipe() {
  return new ValidationPipe({
    whitelist: true,
    transform: true,
    transformOptions: {
      enableImplicitConversion: true,
    },
    exceptionFactory: (validationErrors: ValidationError[]) => {
      const errors = formatValidationErrors(validationErrors);
      const firstMsg = Object.values(errors).flat()[0] || 'Données invalides.';
      return new BadRequestException({
        statusCode: 400,
        message: firstMsg,
        errors,
      });
    },
  });
}
